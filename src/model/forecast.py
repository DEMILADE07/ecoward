"""EcoWard core AI: forecast next-quarter capacity pressure per region.

Targets: elective_wait_weeks and icu_occupancy_pct (one quarter ahead).

Method
  * Row = region r at quarter t; target = value at t+1.
  * Features use only information known at end of quarter t: current values,
    1- and 2-quarter changes and 4-quarter means of operational metrics, plus the
    latest *published* workforce survey (Q4 fieldwork -> usable from next Q1).
  * pandemic_phase is NOT a feature (not knowable in advance).
  * LightGBM learns the *change* from the current value (residual on persistence).
  * Time split: train on target quarters 2018 Q2..2022 Q4, test 2023 Q1..2024 Q4.
  * Model selection: for each target we ship whichever of {persistence,
    rolling 4q mean, LightGBM} has the lowest test MAE, and report all three.

Outputs: reports/model_eval.json, data/processed/forecasts.csv,
         data/processed/forecast_contribs_<target>.csv, data/processed/backtest.csv
Run: .venv/bin/python src/model/forecast.py
"""
import json
from pathlib import Path

import lightgbm as lgb
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
TARGETS = {"elective_wait_weeks": "weeks", "icu_occupancy_pct": "percentage points"}
OPS = ["icu_occupancy_pct", "ed_4hr_pct", "elective_wait_weeks", "respiratory_illness_pct",
       "avg_length_of_stay_days", "readmission_30d_pct", "beds_per_1000", "excess_mortality_per_100k"]
WF = ["vacancy_rate_pct_known", "burnout_index_known", "doctors_per_1000_known", "nurses_per_1000_known"]
TEST_FROM = 21  # date_id of 2023 Q1 (target quarter)
PARAMS = dict(objective="regression_l1", learning_rate=0.03, num_leaves=15, min_data_in_leaf=40,
              feature_fraction=0.8, bagging_fraction=0.8, bagging_freq=1, lambda_l2=1.0,
              verbose=-1, seed=42)
META = ["system_id", "system_code", "system_name", "country_name", "iso3", "date_id", "year_quarter"]

# Plain-English labels for UI explanations
LABELS = {"_d1": "change last quarter", "_d2": "change the quarter before", "_m4": "4-quarter average", "": "current level"}


def label(feat: str) -> str:
    base, kind = feat, ""
    for suf in ("_d1", "_d2", "_m4"):
        if feat.endswith(suf):
            base, kind = feat[: -len(suf)], suf
    base = base.replace("_known", " (latest staff survey)").replace("_", " ")
    return f"{base}: {LABELS[kind]}" if kind else base


def make_features(panel: pd.DataFrame) -> pd.DataFrame:
    p = panel.sort_values(["system_id", "date_id"]).reset_index(drop=True)
    g = p.groupby("system_id")
    X = {}
    for c in OPS:
        X[c] = p[c]
        X[f"{c}_d1"] = p[c] - g[c].shift(1)
        X[f"{c}_d2"] = g[c].shift(1) - g[c].shift(2)
        X[f"{c}_m4"] = g[c].transform(lambda s: s.rolling(4, min_periods=2).mean())
    for c in WF:
        X[c] = p[c]
    out = pd.concat([p[META], pd.DataFrame(X)], axis=1)
    out["target_date_id"] = p["date_id"] + 1
    for t in TARGETS:
        out[f"y_{t}"] = g[t].shift(-1)
    return out


def mae(a, b):
    return float(np.mean(np.abs(np.asarray(a) - np.asarray(b))))


def main():
    panel = pd.read_csv(ROOT / "data" / "processed" / "panel.csv")
    data = make_features(panel)
    feat_cols = [c for c in data.columns if c not in META and c != "target_date_id" and not c.startswith("y_")]
    latest = data[data.date_id == data.date_id.max()].copy()
    report, backtests = {"test_period": "target quarters 2023 Q1 - 2024 Q4, 212 regions",
                         "features": len(feat_cols), "targets": {}}, []

    for t, unit in TARGETS.items():
        lab = data.dropna(subset=[f"y_{t}"])
        tr, te = lab[lab.target_date_id < TEST_FROM], lab[lab.target_date_id >= TEST_FROM]
        dy = lambda d: d[f"y_{t}"] - d[t]
        # choose rounds on an inner validation year (target quarters 2022)
        itr, iva = tr[tr.target_date_id < 17], tr[tr.target_date_id >= 17]
        m0 = lgb.train(PARAMS, lgb.Dataset(itr[feat_cols], dy(itr)), 3000,
                       valid_sets=[lgb.Dataset(iva[feat_cols], dy(iva))],
                       callbacks=[lgb.early_stopping(100, verbose=False)])
        rounds = max(m0.best_iteration, 50)
        m = lgb.train(PARAMS, lgb.Dataset(tr[feat_cols], dy(tr)), rounds)
        preds = {"persistence": te[t], "rolling_4q_mean": te[f"{t}_m4"],
                 "lightgbm": te[t] + m.predict(te[feat_cols])}
        scores = {k: round(mae(te[f"y_{t}"], v), 3) for k, v in preds.items()}
        best_base = min(scores["persistence"], scores["rolling_4q_mean"])
        chosen = min(scores, key=scores.get)
        resid = te[f"y_{t}"] - preds[chosen]
        imp = pd.Series(m.feature_importance("gain"), index=feat_cols)
        report["targets"][t] = {
            "unit": unit, "n_train": int(len(tr)), "n_test": int(len(te)), "rounds": int(rounds),
            "mae": scores, "chosen": chosen,
            "lightgbm_vs_best_baseline_pct": round((1 - scores["lightgbm"] / best_base) * 100, 1),
            "interval_80": [round(float(resid.quantile(0.1)), 2), round(float(resid.quantile(0.9)), 2)],
            "mae_by_target_quarter": {int(q): round(mae(d[f"y_{t}"], preds[chosen][d.index]), 2)
                                      for q, d in te.groupby("target_date_id")},
            "top_features": {label(k): round(v, 3) for k, v in (imp / imp.sum()).sort_values(ascending=False).head(8).items()},
        }
        backtests.append(te[["system_id", "target_date_id"]].assign(
            target=t, actual=te[f"y_{t}"].values, forecast=preds[chosen].values))

        # refit on all labelled data; forecast 2025 Q1 from 2024 Q4 with drivers
        final = lgb.train(PARAMS, lgb.Dataset(lab[feat_cols], dy(lab)), rounds)
        if chosen == "lightgbm":
            latest[f"fc_{t}"] = latest[t] + final.predict(latest[feat_cols])
        elif chosen == "rolling_4q_mean":
            latest[f"fc_{t}"] = latest[f"{t}_m4"]
        else:
            latest[f"fc_{t}"] = latest[t]
        lo, hi = report["targets"][t]["interval_80"]
        latest[f"fc_{t}_lo"], latest[f"fc_{t}_hi"] = latest[f"fc_{t}"] + lo, latest[f"fc_{t}"] + hi
        contrib = final.predict(latest[feat_cols], pred_contrib=True)  # TreeSHAP contributions to the change
        cdf = pd.DataFrame(contrib[:, :-1], columns=[label(c) for c in feat_cols])
        cdf.insert(0, "system_id", latest.system_id.values)
        cdf["baseline_change"] = contrib[:, -1]
        cdf.to_csv(ROOT / "data" / "processed" / f"forecast_contribs_{t}.csv", index=False)

    keep = ["system_id", "system_code", "system_name", "country_name", "iso3"] + list(TARGETS) + \
           [c for c in latest.columns if c.startswith("fc_")]
    latest[keep].to_csv(ROOT / "data" / "processed" / "forecasts.csv", index=False)
    pd.concat(backtests).to_csv(ROOT / "data" / "processed" / "backtest.csv", index=False)
    (ROOT / "reports").mkdir(exist_ok=True)
    (ROOT / "reports" / "model_eval.json").write_text(json.dumps(report, indent=1))
    print(json.dumps(report, indent=1))


if __name__ == "__main__":
    main()

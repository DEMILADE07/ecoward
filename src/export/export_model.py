"""Export the final EcoWard forecasting models so the web app can run them in the browser.

Refits the same final models as src/model/forecast.py (same params, rounds and data),
checks they reproduce data/processed/forecasts.csv, and writes compact trees to
web/src/data/lgbm.json, plus a sample input sheet (Brazil Region 03, last 4 quarters).
Run: .venv/bin/python src/export/export_model.py
"""
import json
import sys
from pathlib import Path

import lightgbm as lgb
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "src" / "model"))
from forecast import META, OPS, PARAMS, TARGETS, WF, label, make_features  # noqa: E402


def compact(node):
    """Flatten a LightGBM tree into parallel arrays (negative child = leaf index)."""
    feat, thr, left, right, dleft, miss, leaf, iv = [], [], [], [], [], [], [], []

    def walk(n):
        if "leaf_value" in n:
            leaf.append(n["leaf_value"])
            return -len(leaf)  # -1 -> leaf 0
        i = len(feat)
        iv.append(n["internal_value"]); feat.append(n["split_feature"]); thr.append(n["threshold"]); dleft.append(int(n["default_left"]))
        miss.append({"None": 0, "Zero": 1, "NaN": 2}[n["missing_type"]])
        left.append(0); right.append(0)
        left[i] = walk(n["left_child"]); right[i] = walk(n["right_child"])
        return i

    root = walk(node)
    return {"root": root, "f": feat, "t": thr, "l": left, "r": right, "d": dleft, "m": miss, "v": leaf, "iv": iv}


def main():
    panel = pd.read_csv(ROOT / "data" / "processed" / "panel.csv")
    data = make_features(panel)
    feat_cols = [c for c in data.columns if c not in META and c != "target_date_id" and not c.startswith("y_")]
    ev = json.loads((ROOT / "reports" / "model_eval.json").read_text())
    fc = pd.read_csv(ROOT / "data" / "processed" / "forecasts.csv").set_index("system_id")
    latest = data[data.date_id == data.date_id.max()]
    out = {"features": feat_cols, "labels": [label(c) for c in feat_cols], "ops": OPS, "wf": WF, "targets": {}}
    for t in TARGETS:
        lab = data.dropna(subset=[f"y_{t}"])
        rounds = ev["targets"][t]["rounds"]
        m = lgb.train(PARAMS, lgb.Dataset(lab[feat_cols], lab[f"y_{t}"] - lab[t]), rounds)
        pred = latest[t].values + m.predict(latest[feat_cols])
        ref = fc.loc[latest.system_id.values, f"fc_{t}"].values
        print(t, "max diff vs forecasts.csv:", float(np.max(np.abs(pred - ref))))
        dump = m.dump_model()
        out["targets"][t] = {"unit": TARGETS[t], "interval_80": ev["targets"][t]["interval_80"],
                             "mae": ev["targets"][t]["mae"]["lightgbm"],
                             "trees": [compact(tr["tree_structure"]) for tr in dump["tree_info"]]}
    (ROOT / "web" / "src" / "data" / "lgbm.json").write_text(json.dumps(out, separators=(",", ":")))

    # sample sheet: Brazil Region 03, last 4 quarters
    sid = 163
    cols = ["year_quarter"] + OPS
    s = panel[panel.system_id == sid].sort_values("date_id").tail(4)
    wf = {c.replace("_known", ""): round(float(s[c].iloc[-1]), 3) for c in WF}
    sample = {"region": s.system_name.iloc[-1], "rows": s[cols].round(3).to_dict("records"), "survey": wf,
              "expected": {t: round(float(fc.loc[sid, f"fc_{t}"]), 3) for t in TARGETS}}
    (ROOT / "web" / "src" / "data" / "sample_sheet.json").write_text(json.dumps(sample, indent=1))
    print(json.dumps(sample, indent=1))


if __name__ == "__main__":
    main()

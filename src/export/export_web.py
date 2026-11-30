"""Export processed data, forecasts and findings as JSON for the EcoWard web app (web/src/data).
Run after build.py, brief_findings.py, forecast.py:  .venv/bin/python src/export/export_web.py
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
P = ROOT / "data" / "processed"
OUT = ROOT / "web" / "src" / "data"
OUT.mkdir(parents=True, exist_ok=True)

panel = pd.read_csv(P / "panel.csv")
fc = pd.read_csv(P / "forecasts.csv")
ev = json.loads((ROOT / "reports" / "model_eval.json").read_text())
fnd = json.loads((ROOT / "reports" / "findings.json").read_text())
wf = pd.read_csv(ROOT / "data" / "raw" / "workforce.csv", encoding="utf-8-sig")
bt = pd.read_csv(P / "backtest.csv")
factors = pd.read_csv(ROOT / "data" / "external" / "waste_factors.csv")


def r(x, n=2):
    return None if pd.isna(x) else round(float(x), n)


def dump(name, obj):
    (OUT / name).write_text(json.dumps(obj, separators=(",", ":"), ensure_ascii=False))
    print(f"{name}: {(OUT / name).stat().st_size / 1024:.0f} KB")


# ---------------- regions (latest quarter + scores) ----------------
L = panel[panel.date_id == 28].merge(fc.drop(columns=["system_code", "system_name", "country_name", "iso3",
                                                      "elective_wait_weeks", "icu_occupancy_pct"]), on="system_id")
L["peer_los"] = L.groupby("income_group").avg_length_of_stay_days.transform("median")
L["los_gap"] = L.avg_length_of_stay_days - L.peer_los
pct = lambda c, asc=True: L[c].rank(pct=True, ascending=asc)
L["pressure"] = 100 * (0.35 * pct("fc_elective_wait_weeks") + 0.25 * pct("fc_icu_occupancy_pct")
                       + 0.2 * pct("ed_4hr_pct", asc=False) + 0.2 * pct("burnout_index_known"))
L["eco_opportunity"] = 100 * L.los_gap.clip(lower=0).rank(pct=True)
w24 = wf[wf.survey_year == 2024].set_index("system_id")
regions = []
for _, x in L.iterrows():
    regions.append(dict(
        id=int(x.system_id), code=x.system_code, name=x.system_name, country=x.country_name, iso3=x.iso3,
        income=x.income_group, who=x.who_region, area=x.area_type, pop_k=int(x.population_thousands),
        hospitals=int(x.hospitals_count), beds=r(x.beds_est, 0), beds_per_1000=r(x.beds_per_1000),
        icu=r(x.icu_occupancy_pct, 1), ed=r(x.ed_4hr_pct, 1), wait=r(x.elective_wait_weeks, 1),
        los=r(x.avg_length_of_stay_days, 2), readmit=r(x.readmission_30d_pct, 1),
        spend=r(x.health_spend_per_capita_usd, 0), resp=r(x.respiratory_illness_pct, 2),
        burnout=r(w24.loc[x.system_id, "burnout_index"], 1), vacancy=r(w24.loc[x.system_id, "vacancy_rate_pct"], 1),
        nurses=r(w24.loc[x.system_id, "nurses_per_1000"], 2), doctors=r(w24.loc[x.system_id, "doctors_per_1000"], 2),
        fc_wait=r(x.fc_elective_wait_weeks, 2), fc_wait_lo=r(x.fc_elective_wait_weeks_lo, 2), fc_wait_hi=r(x.fc_elective_wait_weeks_hi, 2),
        fc_icu=r(x.fc_icu_occupancy_pct, 1), fc_icu_lo=r(x.fc_icu_occupancy_pct_lo, 1), fc_icu_hi=r(x.fc_icu_occupancy_pct_hi, 1),
        peer_los=r(x.peer_los, 2), los_gap=r(x.los_gap, 2), pressure=r(x.pressure, 0), eco=r(x.eco_opportunity, 0),
    ))
dump("regions.json", regions)

# ---------------- per-region quarterly series ----------------
quarters = panel.drop_duplicates("date_id").sort_values("date_id")[["date_id", "year_quarter", "pandemic_phase"]]
S = {}
for sid, g in panel.sort_values("date_id").groupby("system_id"):
    S[int(sid)] = {k: [r(v, 2) for v in g[c]] for k, c in
                   [("wait", "elective_wait_weeks"), ("icu", "icu_occupancy_pct"), ("ed", "ed_4hr_pct"),
                    ("los", "avg_length_of_stay_days"), ("readmit", "readmission_30d_pct")]}
dump("series.json", {"quarters": quarters.year_quarter.tolist(), "phases": quarters.pandemic_phase.tolist(), "regions": S})

# ---------------- forecast drivers (top 6 per region per target) ----------------
D = {}
for t, k in [("elective_wait_weeks", "wait"), ("icu_occupancy_pct", "icu")]:
    c = pd.read_csv(P / f"forecast_contribs_{t}.csv")
    for _, row in c.iterrows():
        v = row.drop(["system_id", "baseline_change"])
        top = v.reindex(v.abs().sort_values(ascending=False).index).head(6)
        D.setdefault(int(row.system_id), {})[k] = [[n, r(val, 3)] for n, val in top.items()]
dump("drivers.json", D)

# ---------------- country aggregates for the map / insights ----------------
C = []
cy = panel.groupby(["country_name", "iso3", "income_group", "who_region", "is_eu_member"])
for (cn, iso, inc, who, eu), g in cy:
    reg = [x for x in regions if x["iso3"] == iso]
    C.append(dict(country=cn, iso3=iso, income=inc, who=who, eu=bool(eu),
                  pressure=r(np.mean([x["pressure"] for x in reg]), 0),
                  fc_wait=r(np.mean([x["fc_wait"] for x in reg]), 1),
                  wait_2019=r(g[g.year == 2019].elective_wait_weeks.mean(), 1),
                  wait_2024=r(g[g.year == 2024].elective_wait_weeks.mean(), 1),
                  icu_pre=r(g[g.pandemic_phase == "Pre-Pandemic"].icu_occupancy_pct.mean(), 1),
                  icu_acute=r(g[g.pandemic_phase == "Acute Pandemic"].icu_occupancy_pct.mean(), 1),
                  los=r(g.avg_length_of_stay_days.mean(), 1), regions=len(reg)))
dump("countries.json", C)

# ---------------- insights (brief answers, chart-ready) ----------------
q = panel.groupby("year_quarter").agg(ed=("ed_4hr_pct", "mean"), icu=("icu_occupancy_pct", "mean"),
                                      wait=("elective_wait_weeks", "mean"), resp=("respiratory_illness_pct", "mean")).reset_index()
eu = panel[panel.is_eu_member.astype(bool)]
uk = panel[panel.iso3 == "GBR"]
grp = lambda df, col: df.groupby(["country_name", "year"])[col].mean().groupby("year").mean()
nord = panel[panel.country_name.isin(["Sweden", "Norway", "Denmark", "Finland", "Germany"])]
wfc = wf.merge(panel[["country_id", "is_eu_member", "iso3", "income_group"]].drop_duplicates(), on="country_id")
ins = dict(
    quarterly=[dict(q=a, ed=r(b, 1), icu=r(c, 1), wait=r(d, 1), resp=r(e, 2)) for a, b, c, d, e in q.itertuples(index=False)],
    phases=quarters.pandemic_phase.tolist(),
    uk_eu_wait=[dict(year=int(y), uk=r(uk[uk.year == y].elective_wait_weeks.mean(), 1), eu=r(grp(eu, "elective_wait_weeks")[y], 1)) for y in range(2018, 2025)],
    uk_eu_spend=[dict(year=int(y), uk=r(uk[uk.year == y].health_spend_per_capita_usd.mean(), 0), eu=r(grp(eu, "health_spend_per_capita_usd")[y], 0)) for y in range(2018, 2025)],
    nordic=[dict(q=yq, **{c: r(v, 1) for c, v in g.groupby("country_name").elective_wait_weeks.mean().items()})
            for yq, g in nord[nord.year >= 2021].groupby("year_quarter")],
    burnout=[dict(year=int(y), burnout=r(g.burnout_index.mean(), 1), vacancy=r(g.vacancy_rate_pct.mean(), 1)) for y, g in wf.groupby("survey_year")],
    vac_burn=[[r(a, 1), r(b, 1)] for a, b in wf[["burnout_index", "vacancy_rate_pct"]].values],
    uk_eu_vac=[dict(year=int(y), uk=r(wfc[(wfc.iso3 == "GBR") & (wfc.survey_year == y)].vacancy_rate_pct.mean(), 1),
                    eu=r(wfc[wfc.is_eu_member.astype(bool) & (wfc.survey_year == y)].groupby("country_id").vacancy_rate_pct.mean().mean(), 1)) for y in range(2018, 2025)],
    icu_change=[dict(country=k, change=v) for k, v in fnd["icu_change_by_country"].items()],
    findings=fnd,
)
dump("insights.json", ins)

# ---------------- model + backtest + factors ----------------
bw = bt[bt.target == "elective_wait_weeks"]
dump("model.json", dict(eval=ev, backtest={int(s): [[int(a), r(b, 2), r(c, 2)] for a, b, c in g[["target_date_id", "actual", "forecast"]].values]
                                          for s, g in bw.groupby("system_id")}))
dump("factors.json", factors.fillna("").to_dict(orient="records"))
import json as _json
dump("reality.json", _json.loads((ROOT / "reports" / "reality_check.json").read_text()))
dump("growth.json", _json.loads((ROOT / "reports" / "growth.json").read_text()))

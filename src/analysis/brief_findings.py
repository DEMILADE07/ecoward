"""Answer every analysis area in CHALLENGE_BRIEF.docx with a measured number.

Aggregation convention (state this in the report's method notes):
  * A country's value for a period = unweighted mean over its regions and the
    quarters in that period.
  * A group's value (EU, high-income, WHO region...) = unweighted mean of its
    member countries' values, so countries with more regions don't dominate.
Output: reports/findings.md (human-readable) and reports/findings.json.

Run: .venv/bin/python src/analysis/brief_findings.py
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
panel = pd.read_csv(ROOT / "data" / "processed" / "panel.csv")
wf = pd.read_csv(ROOT / "data" / "raw" / "workforce.csv", encoding="utf-8-sig").merge(
    pd.read_csv(ROOT / "data" / "raw" / "country.csv", encoding="utf-8-sig"), on="country_id")

PHASES = ["Pre-Pandemic", "Acute Pandemic", "Recovery", "Post-Pandemic"]
F: dict = {}
lines: list[str] = []


def h(t): lines.append(f"\n## {t}\n")
def say(t): lines.append(f"- {t}")


def country_mean(df, col, by=()):
    return df.groupby(["country_name", *by])[col].mean()


def group_mean(df, col, mask, by=()):
    """Mean of country means for countries where mask is true."""
    cm = df[mask].groupby(["country_name", *by])[col].mean()
    return cm.groupby(list(by)).mean() if by else cm.mean()


# ---------------------------------------------------------------- 1. shock
h("1. The pandemic shock in acute care")
icu = country_mean(panel, "icu_occupancy_pct", ["pandemic_phase"]).unstack()
icu["change_pts"] = icu["Acute Pandemic"] - icu["Pre-Pandemic"]
icu = icu.sort_values("change_pts")
F["icu_pre_mean"] = round(icu["Pre-Pandemic"].mean(), 1)
F["icu_acute_mean"] = round(icu["Acute Pandemic"].mean(), 1)
F["icu_change_by_country"] = icu["change_pts"].round(1).to_dict()
say(f"ICU occupancy (mean of country means): pre-pandemic {F['icu_pre_mean']}% -> acute {F['icu_acute_mean']}% "
    f"(+{F['icu_acute_mean'] - F['icu_pre_mean']:.1f} pts).")
say(f"Change by country ranges from +{icu.change_pts.min():.1f} pts ({icu.index[0]}) to "
    f"+{icu.change_pts.max():.1f} pts ({icu.index[-1]}); median +{icu.change_pts.median():.1f}, "
    f"sd {icu.change_pts.std():.1f}. Countries rising >=5 pts: {(icu.change_pts >= 5).sum()}/32.")

ed_q = panel.groupby(["date_id", "year_quarter"])["ed_4hr_pct"].mean().reset_index()
low = ed_q.loc[ed_q.ed_4hr_pct.idxmin()]
pre_ed = panel[panel.pandemic_phase == "Pre-Pandemic"].ed_4hr_pct.mean()
F["ed_low_quarter"], F["ed_low_value"] = low.year_quarter, round(low.ed_4hr_pct, 1)
F["ed_pre_mean"] = round(pre_ed, 1)
F["ed_2024q4"] = round(ed_q.ed_4hr_pct.iloc[-1], 1)
say(f"ED 4-hour performance fell furthest in {low.year_quarter}: {low.ed_4hr_pct:.1f}% vs pre-pandemic "
    f"mean {pre_ed:.1f}% ({low.ed_4hr_pct - pre_ed:+.1f} pts). By 2024 Q4 it was {F['ed_2024q4']}%, "
    "i.e. the trough came in the Recovery phase, not the acute phase.")

resp_q = panel.groupby(["date_id", "year_quarter"])["respiratory_illness_pct"].mean().reset_index()
pre_resp = panel[panel.pandemic_phase == "Pre-Pandemic"].respiratory_illness_pct
pre_lo, pre_hi = pre_resp.groupby(panel.date_id).mean().agg(["min", "max"])
peak = resp_q.loc[resp_q.respiratory_illness_pct.idxmax()]
after_peak = resp_q[resp_q.date_id > peak.date_id]
back = after_peak[after_peak.respiratory_illness_pct <= pre_hi]
F["resp_pre_mean"] = round(pre_resp.mean(), 2)
F["resp_peak"] = [peak.year_quarter, round(peak.respiratory_illness_pct, 2)]
F["resp_return_quarter"] = back.year_quarter.iloc[0] if len(back) else None
say(f"Respiratory illness: pre-pandemic mean {pre_resp.mean():.2f}% (quarterly range {pre_lo:.2f}-{pre_hi:.2f}); "
    f"peak {peak.respiratory_illness_pct:.2f}% in {peak.year_quarter}; first back within pre-pandemic range in "
    f"{F['resp_return_quarter']}.")
say("Phase means: " + ", ".join(f"{p} {panel[panel.pandemic_phase == p].respiratory_illness_pct.mean():.2f}%" for p in PHASES))

# ---------------------------------------------------------------- 2. backlog
h("2. The elective backlog and who recovered")
yr = country_mean(panel, "elective_wait_weeks", ["year"]).unstack()
d = (yr[2021] - yr[2019]).sort_values()
F["wait_2019"], F["wait_2021"] = round(yr[2019].mean(), 1), round(yr[2021].mean(), 1)
med = d.median()
similar = d[(d - med).abs() <= 1.0]
F["wait_change_median"] = round(med, 1)
F["wait_similar_count"] = int(len(similar))
say(f"Elective wait (mean of countries): 2019 {F['wait_2019']} wks -> 2021 {F['wait_2021']} wks.")
say(f"Change 2019->2021: median +{med:.1f} wks; {len(similar)}/32 countries within +/-1 week of the median "
    f"(range {d.min():+.1f} {d.idxmin()} to {d.max():+.1f} {d.idxmax()}).")
pct = (yr[2021] / yr[2019] - 1) * 100
F["wait_pct_change_median"] = round(pct.median(), 1)
say(f"In relative terms: median +{pct.median():.0f}% (IQR {pct.quantile(.25):.0f}%-{pct.quantile(.75):.0f}%).")

nord = ["Sweden", "Norway", "Denmark", "Finland", "Germany"]
nq = (panel[panel.country_name.isin(nord) & (panel.year >= 2021)]
      .groupby(["year_quarter", "country_name"]).elective_wait_weeks.mean().unstack())
F["nordic_de_waits"] = nq.round(1).to_dict()
for c in nord:
    s = nq[c]
    say(f"{c}: 2021 Q1 {s.iloc[0]:.1f} -> 2024 Q4 {s.iloc[-1]:.1f} wks (peak {s.max():.1f} in {s.idxmax()}; "
        f"2019 level {yr.loc[c, 2019]:.1f}).")

eu = panel.is_eu_member.astype(bool)
uk_y = panel[panel.is_uk].groupby("year").elective_wait_weeks.mean()
eu_y = group_mean(panel, "elective_wait_weeks", eu, ["year"])
tbl = pd.DataFrame({"UK": uk_y, "EU": eu_y, "UK_vs_2019": uk_y - uk_y[2019]}).round(1)
F["uk_vs_eu_waits"] = tbl.to_dict()
say("UK vs EU elective waits by year (wks): " + "; ".join(
    f"{y}: UK {r.UK} / EU {r.EU} (UK vs 2019 {r.UK_vs_2019:+.1f})" for y, r in tbl.iterrows()))

# ---------------------------------------------------------------- 3. spend
h("3. Health spending")
uk_s = panel[panel.is_uk].groupby("year").health_spend_per_capita_usd.mean()
eu_s = group_mean(panel, "health_spend_per_capita_usd", eu, ["year"])
F["spend_uk_avg"] = round(panel[panel.is_uk].health_spend_per_capita_usd.mean())
F["spend_eu_avg"] = round(group_mean(panel, "health_spend_per_capita_usd", eu))
say(f"Whole-period average spend per person: UK ${F['spend_uk_avg']:,} vs EU ${F['spend_eu_avg']:,} "
    f"({(F['spend_uk_avg'] / F['spend_eu_avg'] - 1) * 100:+.1f}%).")
say("By year: " + "; ".join(f"{y}: UK ${uk_s[y]:,.0f} / EU ${eu_s[y]:,.0f} ({(uk_s[y]/eu_s[y]-1)*100:+.1f}%)" for y in uk_s.index))
F["spend_by_year"] = pd.DataFrame({"UK": uk_s, "EU": eu_s}).round(0).to_dict()

# ---------------------------------------------------------------- 4. workforce
h("4. The workforce under strain")
b = wf.groupby("survey_year").burnout_index.mean()
F["burnout_by_year"] = b.round(1).to_dict()
say("Burnout index by survey year: " + ", ".join(f"{y} {v:.1f}" for y, v in b.items()) + f". Peak {b.idxmax()} ({b.max():.1f}).")
r = wf[["burnout_index", "vacancy_rate_pct"]].corr().iloc[0, 1]
slope, icpt = np.polyfit(wf.burnout_index, wf.vacancy_rate_pct, 1)
F["vac_burnout_r"], F["vac_burnout_slope"] = round(r, 2), round(slope, 3)
say(f"Vacancy vs burnout, all {len(wf)} region-years: r = {r:.2f}; each +10 burnout points ~ {slope*10:+.2f} pts vacancy.")
within = wf.groupby("survey_year")[["burnout_index", "vacancy_rate_pct"]].corr().xs("burnout_index", level=1)["vacancy_rate_pct"]
say("Within-year correlations (removes the shared time trend): " + ", ".join(f"{y} {v:.2f}" for y, v in within.items()))
F["vac_burnout_r_within_year"] = within.round(2).to_dict()

uk_v = wf[wf.iso3 == "GBR"].groupby("survey_year").vacancy_rate_pct.mean()
eu_v = wf[wf.is_eu_member.astype(bool)].groupby(["country_name", "survey_year"]).vacancy_rate_pct.mean().groupby("survey_year").mean()
say("Vacancy rate UK vs EU: " + "; ".join(f"{y}: {uk_v[y]:.1f}% / {eu_v[y]:.1f}%" for y in uk_v.index)
    + f". Period avg UK {uk_v.mean():.1f}% vs EU {eu_v.mean():.1f}%.")
F["vacancy_uk_eu"] = pd.DataFrame({"UK": uk_v, "EU": eu_v}).round(1).to_dict()

hi = wf[(wf.income_group == "High income") & (wf.iso3 != "GBR")]
uk_b = wf[wf.iso3 == "GBR"].groupby("survey_year").burnout_index.mean()
hi_b = hi.groupby(["country_name", "survey_year"]).burnout_index.mean().groupby("survey_year").mean()
F["burnout_change_2022_2024"] = {"UK": round(uk_b[2024] - uk_b[2022], 1), "other_HIC": round(hi_b[2024] - hi_b[2022], 1)}
say(f"Burnout change 2022->2024: UK {uk_b[2022]:.1f} -> {uk_b[2024]:.1f} ({uk_b[2024]-uk_b[2022]:+.1f}); "
    f"other high-income {hi_b[2022]:.1f} -> {hi_b[2024]:.1f} ({hi_b[2024]-hi_b[2022]:+.1f}).")

# ---------------------------------------------------------------- 5. disease
h("5. Long-running disease trends")
for col, label in [("cardiovascular_prevalence_pct", "Cardiovascular prevalence"), ("diabetes_prevalence_pct", "Diabetes prevalence")]:
    t = panel.groupby(["who_region", "country_name", "year"])[col].mean().groupby(["who_region", "year"]).mean().unstack()
    ch = (t[2024] - t[2018])
    F[f"{col}_2018_2024"] = pd.DataFrame({"2018": t[2018], "2024": t[2024], "change": ch}).round(2).to_dict()
    say(f"{label} 2018 -> 2024 by WHO region: " + "; ".join(f"{reg}: {t.loc[reg, 2018]:.2f} -> {t.loc[reg, 2024]:.2f} ({ch[reg]:+.2f})" for reg in t.index))
inc = panel[panel.income_group.isin(["High income", "Low income"])]
ct = inc.groupby(["income_group", "country_name", "year"]).cancer_incidence_per_100k.mean().groupby(["income_group", "year"]).mean().unstack()
F["cancer_hi_lo"] = ct.round(1).to_dict()
for g in ct.index:
    s = ct.loc[g]
    say(f"Recorded cancer incidence, {g}: 2018 {s[2018]:.1f} -> 2024 {s[2024]:.1f} per 100k ({(s[2024]/s[2018]-1)*100:+.1f}%).")
say("Interpretation: 'recorded' depends on diagnostic and registry capacity and on population age (crude rate); "
    "a lower or faster-rising recorded rate in low-income countries may reflect detection, not true incidence.")

# ---------------------------------------------------------------- EcoWard angles
h("EcoWard: capacity & resource-efficiency signals (supports the supply/waste sections)")
los_c = country_mean(panel, "avg_length_of_stay_days").sort_values()
F["los_country_range"] = [los_c.index[0], round(los_c.iloc[0], 1), los_c.index[-1], round(los_c.iloc[-1], 1)]
say(f"Average length of stay by country: {los_c.iloc[0]:.1f} days ({los_c.index[0]}) to {los_c.iloc[-1]:.1f} ({los_c.index[-1]}).")
say("LOS by phase: " + ", ".join(f"{p} {panel[panel.pandemic_phase == p].avg_length_of_stay_days.mean():.2f}" for p in PHASES)
    + " (flat: the pandemic did not move LOS in this scenario).")
say("Readmission 30d by phase: " + ", ".join(f"{p} {panel[panel.pandemic_phase == p].readmission_30d_pct.mean():.2f}%" for p in PHASES))
rl = panel.groupby("country_name")[["avg_length_of_stay_days", "readmission_30d_pct"]].mean().corr().iloc[0, 1]
F["los_readmit_country_r"] = round(rl, 2)
say(f"Country-level correlation LOS vs 30-day readmission: r = {rl:.2f} (does shorter stay go with more readmissions?).")
bed = panel.groupby("year").beds_per_1000.mean()
say(f"Beds per 1,000: {bed[2018]:.2f} (2018) -> {bed[2024]:.2f} (2024), {(bed[2024]/bed[2018]-1)*100:+.1f}%.")

out = ROOT / "reports"
out.mkdir(exist_ok=True)
(out / "findings.md").write_text("# Brief findings (auto-generated: synthetic data, scenario only)\n" + "\n".join(lines) + "\n")
(out / "findings.json").write_text(json.dumps(F, indent=1, default=str))
print("\n".join(lines))

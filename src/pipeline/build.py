"""Build the cleaned, joined EcoWard panel from the organisers' raw files.

Output: data/processed/panel.csv, one row per region per quarter (212 x 28), with
country/date/region attributes and workforce survey values joined *as known at
that quarter* (survey fieldwork in Q4 of year Y is used from Q1 of Y+1 onward),
so the panel is safe to use for forecasting without leakage.

Run: .venv/bin/python src/pipeline/build.py
"""
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data" / "processed"

WF_COLS = ["doctors_per_1000", "nurses_per_1000", "vacancy_rate_pct",
           "burnout_index", "international_recruit_pct"]


def read(name: str) -> pd.DataFrame:
    return pd.read_csv(RAW / name, encoding="utf-8-sig")


def build() -> pd.DataFrame:
    perf = read("fact_health_performance.csv")
    date = read("date.csv")
    country = read("country.csv")
    system = read("health_system.csv")
    wf = read("workforce.csv")

    # --- integrity checks -------------------------------------------------
    assert len(perf) == 212 * 28, len(perf)
    assert not perf.duplicated(["system_id", "date_id"]).any()
    assert len(wf) == 212 * 7 and not wf.duplicated(["system_id", "survey_year"]).any()
    chk = perf.merge(system[["system_id", "country_id"]], on="system_id", suffixes=("", "_sys"))
    assert (chk.country_id == chk.country_id_sys).all(), "fact country != region country"

    # --- joins (fact -> dims; region's country via fact country_id) -------
    panel = (perf
             .merge(date, on="date_id", how="left", validate="many_to_one")
             .merge(country, on="country_id", how="left", validate="many_to_one")
             .merge(system.drop(columns="country_id"), on="system_id", how="left",
                    validate="many_to_one"))

    # --- workforce, two views ---------------------------------------------
    # (a) same-year survey (for descriptive analysis only)
    same = wf[["system_id", "survey_year"] + WF_COLS].rename(columns={"survey_year": "year"})
    panel = panel.merge(same.rename(columns={c: f"{c}_survey_year" for c in WF_COLS}),
                        on=["system_id", "year"], how="left", validate="many_to_one")
    # (b) latest survey *available* at the quarter (leak-free, for modelling):
    #     Q4 fieldwork of year Y is treated as published from Q1 of Y+1.
    known = wf[["system_id", "survey_year"] + WF_COLS].copy()
    known["year"] = known["survey_year"] + 1
    panel = panel.merge(known.drop(columns="survey_year")
                        .rename(columns={c: f"{c}_known" for c in WF_COLS}),
                        on=["system_id", "year"], how="left", validate="many_to_one")

    # --- derived fields ----------------------------------------------------
    panel["population"] = panel["population_thousands"] * 1000
    panel["beds_est"] = panel["beds_per_1000"] * panel["population_thousands"]
    panel["is_uk"] = panel["iso3"].eq("GBR")
    panel = panel.sort_values(["system_id", "date_id"]).reset_index(drop=True)
    return panel


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    df = build()
    df.to_csv(OUT / "panel.csv", index=False)
    print(f"panel.csv: {df.shape[0]} rows x {df.shape[1]} cols -> {OUT}")

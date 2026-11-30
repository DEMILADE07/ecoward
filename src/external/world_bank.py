"""Pull real-world benchmarks from the World Bank API and compare them with the
organisers' (synthetic) panel.

Why: the brief allows external data, and I wanted to know how far the scenario
sits from reality before recommending anything. The raw pull is cached in
data/external/world_bank.csv so the rest of the pipeline runs offline.

    python src/external/world_bank.py          # uses the cache if present
    python src/external/world_bank.py --refresh
"""
import json, sys, urllib.request
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / "data/external/world_bank.csv"
OUT = ROOT / "reports/reality_check.json"

INDICATORS = {
    "SH.MED.BEDS.ZS": ("beds_per_1000", "beds_per_1000"),
    "SH.XPD.CHEX.PC.CD": ("health_spend_per_capita_usd", "health_spend_per_capita_usd"),
    "SH.MED.PHYS.ZS": ("doctors_per_1000", "doctors_per_1000_survey_year"),
    "SH.MED.NUMW.P3": ("nurses_per_1000", "nurses_per_1000_survey_year"),
}
# not in the organiser data at all: how fast each population is growing and ageing
GROWTH = {
    "SP.POP.GROW": "pop_growth_pct",
    "SP.POP.65UP.TO.ZS": "age65_share_pct",
}
GROWTH_OUT = ROOT / "reports/growth.json"


def pull(iso3s):
    rows = []
    codes = {c: n for c, (n, _) in INDICATORS.items()} | GROWTH
    for code, name in codes.items():
        url = (f"https://api.worldbank.org/v2/country/{';'.join(iso3s)}/indicator/{code}"
               f"?format=json&per_page=5000&date=2010:2024")
        with urllib.request.urlopen(url, timeout=60) as r:
            data = json.load(r)[1] or []
        for d in data:
            if d["value"] is not None:
                rows.append({"indicator": code, "measure": name, "iso3": d["countryiso3code"],
                             "year": int(d["date"]), "value": float(d["value"])})
    df = pd.DataFrame(rows).sort_values(["measure", "iso3", "year"])
    df["source"] = "World Bank WDI API"
    return df


def main():
    country = pd.read_csv(ROOT / "data/raw/country.csv", encoding="utf-8-sig")
    if "--refresh" in sys.argv or not CACHE.exists():
        df = pull(country["iso3"].tolist())
        df.to_csv(CACHE, index=False)
        print(f"pulled {len(df)} World Bank observations -> {CACHE.relative_to(ROOT)}")
    wb = pd.read_csv(CACHE)

    panel = pd.read_csv(ROOT / "data/processed/panel.csv")
    # one value per country: mean of regions in the most recent year both sources share
    out = {"measures": {}, "countries": []}
    per_country = {}
    for code, (name, col) in INDICATORS.items():
        w = wb[wb.measure == name]
        pairs = []
        for iso, g in w.groupby("iso3"):
            g = g[g.year <= 2024]
            if g.empty:
                continue
            last = g.iloc[-1]
            p = panel[panel.iso3 == iso]
            yr = min(int(last.year), int(p.year.max()))
            yr = max(yr, int(p.year.min()))
            synth = p[p.year == yr].groupby("system_id")[col].mean().mean()
            pairs.append({"iso3": iso, "year": int(last.year), "real": round(last.value, 2),
                          "synthetic": round(float(synth), 2)})
            per_country.setdefault(iso, {})[name] = {"real": round(last.value, 2), "year": int(last.year),
                                                     "synthetic": round(float(synth), 2)}
        d = pd.DataFrame(pairs)
        r = d[["real", "synthetic"]].corr().iloc[0, 1]
        mape = ((d.synthetic - d.real).abs() / d.real).median() * 100
        out["measures"][name] = {"indicator": code, "n": len(d), "pearson_r": round(float(r), 3),
                                 "median_abs_pct_diff": round(float(mape), 1)}
        print(f"{name:32s} n={len(d):2d}  r={r:.3f}  median |diff|={mape:.1f}%")
    names = dict(zip(country.iso3, country.country_name))
    out["countries"] = [{"iso3": k, "country": names[k], **v} for k, v in sorted(per_country.items())]
    OUT.write_text(json.dumps(out, indent=1))
    print(f"-> {OUT.relative_to(ROOT)}")

    # growth: average annual population growth over the last 5 years (2020-2024 where available)
    # and the 65+ share now vs ten years earlier
    gr = {}
    for iso in country.iso3:
        g = wb[(wb.iso3 == iso) & (wb.measure == "pop_growth_pct") & (wb.year >= 2020)]
        a = wb[(wb.iso3 == iso) & (wb.measure == "age65_share_pct")].set_index("year").value
        if g.empty or a.empty:
            continue
        last = int(a.index.max())
        gr[iso] = {"country": names[iso], "pop_growth_pct": round(float(g.value.mean()), 2),
                   "growth_years": f"{int(g.year.min())}-{int(g.year.max())}",
                   "age65_share_pct": round(float(a[last]), 1), "age65_year": last,
                   "age65_share_10y_ago": round(float(a.get(last - 10, a.iloc[0])), 1)}
    GROWTH_OUT.write_text(json.dumps(gr, indent=1))
    print(f"growth for {len(gr)} countries -> {GROWTH_OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()

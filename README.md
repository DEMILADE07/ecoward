# EcoWard 🌿 — more care, less waste

Our entry for the **10Alytics Global Hackathon 2026** (Track 1: Health, theme: SDG 12 — Responsible Consumption and Production) from **Team GroundTruth**.

**Live app:** https://ecoward-tau.vercel.app
**Pitch deck:** [docs/EcoWard_TeamGroundTruth_Pitch.pdf](docs/EcoWard_TeamGroundTruth_Pitch.pdf) · **Full report:** [docs/EcoWard_TeamGroundTruth_Report.pdf](docs/EcoWard_TeamGroundTruth_Report.pdf)

---

## Why I built this

The Health track asked us to act like analysts advising a regional health authority: how do you serve more patients, keep supplies available, and cut avoidable waste?

Going through the dataset, two things stood out to me:

1. **The pressure didn't end with the pandemic.** Elective waits jumped from 9.4 to 17.7 weeks between 2019 and 2021. Emergency departments hit their worst point in *2022 Q3* (64.6% seen within 4 hours), during "recovery", not the acute phase. Staff burnout peaked in 2022.
2. **There's a lot of hidden slack in how long people stay in hospital.** Average length of stay ranges from about 4 days to almost 18 days between countries, and it barely moved during the pandemic. Every avoidable bed-day is a bed someone on a waiting list can't use. It also produces waste.

So instead of building a dashboard that only looks backwards, I wanted a tool that **predicts where pressure is building, explains why, and turns that into a concrete waste-reduction plan**. That's EcoWard.

## What it does

**1. Predict.** A LightGBM model forecasts next quarter's elective waiting time and ICU occupancy for all 212 regions.

**2. Explain.** For each region it shows which signals pushed the forecast up or down (TreeSHAP). Staff burnout turned out to be the #2 driver of waiting-time forecasts, which says a lot about the link between workforce strain and the backlog.

**3. Plan.** A scenario planner links the things the data *does* measure (beds, length of stay) to WHO healthcare-waste benchmarks. It runs two levers:
- **Prevent:** close part of the length-of-stay gap to peers → bed-days freed → backlog patients treated without new beds (or waste avoided if capacity isn't reused).
- **Segregate & recycle:** get hazardous waste down to the WHO ~15% benchmark and recycle what's left. Recycling is applied only to the waste remaining *after* prevention, so nothing is counted twice.

**3b. Look ahead to 2030.** Populations keep growing, so the real question is how to treat more people without more waste. EcoWard takes each country's real population growth from the World Bank and carries it to 2030. It compares business as usual (today's stays, 30% of waste burned as hazardous, no recycling) with the EcoWard plan. Across all 212 regions, per quarter in 2030:
- **3.6M more patients** a quarter to treat
- **~101k fewer new beds** needed (299k under business as usual → 198k)
- **51% less waste incinerated than today**, even with the extra patients
- **257k t recycled** instead of burned, up from zero (about 11% of all waste)

It follows the waste hierarchy: **prevent** (shorter avoidable stays), **segregate** (only truly hazardous waste is incinerated), **recycle** (packaging, cardboard, paper, clean rigid plastics, glass and metal).

**3c. Score every region.** The Scorecards tab gives each of the 212 regions a grade from A to F for how efficiently it turns bed-days into care. The grade compares its average stay with income-group peers, with a safety guardrail: a region drops a grade if its 30-day readmissions are more than 2 points above peers, so fast discharges that send patients back don't score well. Each region also lands in one of four boxes:
- **Act now** (34): high pressure and longer stays than peers. One action fixes both.
- **Fix capacity** (24): high pressure, but stays are already efficient, so look at staffing.
- **Green quick win** (68): low pressure, longer stays. The easiest place to cut waste.
- **Monitor** (86): low pressure, efficient stays.

I deliberately didn't grade recycling. The dataset has no measured recycling, so a recycling score would only repeat my own assumptions. Recycling is shown as a *potential* instead, and a waste-audit feed is on the roadmap.

**3d. Try the AI on your own data.** The "Try the AI" page lets anyone fill in a sheet (or upload a CSV) with a region's last 3–4 quarters and get next quarter's wait and ICU forecast, its 80% range and the reasons. It runs the exact trained LightGBM trees in the browser (exported by `src/export/export_model.py`), so nothing is uploaded; the built-in example reproduces the published Brazil Region 03 forecast to the decimal.

**4. Act.** One click generates a board action brief. If an xAI key is configured it's written by Grok, using only EcoWard's numbers. Otherwise it falls back to a data-driven template.

**5. Ask.** "Ask EcoWard" is a chat assistant on every page (Grok 4.7). It answers questions like *"which 3 regions should we act on first?"* using only EcoWard's fact base (findings, forecasts, scenario results, sourced factors), and it says which numbers are observed, forecast or assumed.

There's also a **Board insights** page that answers every question in the challenge brief with a chart and a measured number, and a **Data & sources** page that shows where every number comes from.

## External data (and why I trust the synthetic data)

The organisers' dataset covers hospital performance but has nothing on waste, carbon or cost. So I brought in:

| Source | What it gives us | Used for |
|---|---|---|
| **World Bank WDI API** ([`src/external/world_bank.py`](src/external/world_bank.py)) | 1,520 real observations for the same 32 countries: beds, health spend, doctors, nurses | Reality-checking the synthetic data |
| **World Bank WDI API**: population | 960 observations: annual population growth and the 65+ share | The 2030 growing-population outlook |
| WHO health-care waste fact sheet | 0.5 / 0.2 kg hazardous waste per bed-day (high / low income), ~15% of waste is truly hazardous | Waste generation + the segregation target |
| Rizan et al. 2021, *J. Cleaner Production* | 1,074 / 172 / 21 kg CO₂e per tonne for incineration / energy-from-waste / recycling | Carbon impact |
| NHS Digital disposal prices | £189 / £129 / £100 per tonne | Cost impact |
| Hospital waste audits (McCabe 2024, McGain 2009) | 14–43% of general waste is recyclable | Recyclable share (25%, conservative) |
| US EPA | 4.6 t CO₂ per car per year | Making tonnes relatable |

**Reality check:** compared with the World Bank, the synthetic data tracks reality closely: correlation of **0.99 for beds and health spend, 0.98 for doctors, 0.97 for nurses**. So the scenario ranks countries the way the real world does.

All factors with their sources and status are in [`data/external/waste_factors.csv`](data/external/waste_factors.csv).

## Is the AI actually any good?

I tested it on 2023–2024, quarters the model never saw during training, against two simple rules ("next quarter = this quarter" and "4-quarter average"):

| Forecast | Best simple rule | EcoWard model | Improvement |
|---|---|---|---|
| Elective wait (weeks, MAE) | 1.15 | **1.07** | 7.1% |
| ICU occupancy (pts, MAE) | 3.00 | **2.98** | 0.9% |

The waiting-time model is a clear win. ICU barely beats the baseline. Quarter-to-quarter ICU numbers swing about ±3 points in this data, so there isn't much more signal to find, and I'd rather say that than oversell it.

Things I was careful about:
- No look-ahead. Features only use information available at forecast time, and the annual staff survey (fieldwork in Q4) only enters the model from the following quarter.
- The model never sees the pandemic phase labels, because you wouldn't know those in advance.
- Every number in the app is tagged **Observed**, **AI forecast** or **Assumed**.

## A few headline findings

- ICU occupancy rose **+10.1 points** from pre-pandemic to the acute phase (from +0.5 in Australia to +19.9 in Egypt).
- Sweden, Norway, Denmark, Finland and Germany were back to their 2019 waiting times by 2024. **The UK is still 7.7 weeks above its 2019 level.**
- The UK spends about **14% less per person** than the EU average, every single year, and runs a **12.9% vacancy rate vs 7.8%** in the EU.
- Recorded cancer incidence *fell* 11% in low-income countries while rising in high-income ones. That's almost certainly about detection and registries, not less cancer.
- If the 102 regions that keep patients longer than their peers cut half a day (capped at the peer median) and fixed waste segregation, that's about **35M bed-days, 4.2M extra patients, 291k t CO₂e and $29.5M in disposal costs per quarter** (scenario, assumptions on screen).

Full numbers are in [`reports/findings.md`](reports/findings.md).

## Honest limitations

- The dataset is **synthetic** (simulated by the organisers). Everything here is a finding *within that scenario*, not a claim about real countries.
- The data has no inventory, expiry, procurement, energy or waste fields. The waste side uses published external benchmarks. The CO₂e and cost factors come from UK studies and are applied to every country, and WHO doesn't publish middle-income waste rates, so those are interpolated.
- The 2030 outlook holds each country's 2020–24 population growth flat and assumes demand grows with population. Ageing would add demand on top, so the outlook is conservative.
- General bed occupancy isn't in the data (only ICU), so it's a slider in the planner.
- The forecast drivers show what the model relied on, not proven causes.

## Project structure

```
data/raw/            organiser files (CSV + brief + data dictionary)
data/external/       World Bank pull + waste / carbon / cost factors with sources
src/external/        World Bank API pull + reality check
src/pipeline/        cleaning + joins (with integrity checks)
src/analysis/        answers to every question in the brief
src/model/           forecasting + back-testing + SHAP explanations
src/scenario/        waste / capacity scenario engine
src/export/          exports JSON for the web app
docs/                pitch deck + full project report (PDF)
web/                 the Next.js app (deployed on Vercel)
app/                 early Streamlit prototype (kept as a backup)
reports/             generated findings + model evaluation
```

## How it's deployed

- The web app lives in [`web/`](web) (Next.js 16, React 19, Tailwind, Recharts) and is deployed on **Vercel**, with the project's Root Directory set to `web`. Every push to `main` redeploys automatically.
- All data the app needs is pre-computed by the Python pipeline and exported as JSON into `web/src/data/`, so the site is fast and needs no database.
- The only server-side pieces are two API routes that call xAI's Grok (`grok-4.7` by default): `web/src/app/api/brief/route.ts` writes the board brief, and `web/src/app/api/ask/route.ts` powers the Ask EcoWard chat (streamed). The key is a Vercel environment variable (`XAI_API_KEY`), never in the repo. Without it, the brief falls back to a template and the chat says it's unavailable.

## Running it yourself

```bash
# analysis + model (Python 3.12)
python3.12 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python src/pipeline/build.py
.venv/bin/python src/external/world_bank.py      # uses the cached pull; --refresh to re-download
.venv/bin/python src/analysis/brief_findings.py
.venv/bin/python src/model/forecast.py
.venv/bin/python src/export/export_web.py
.venv/bin/python src/export/export_model.py   # trees for the Try the AI page

# web app
cd web && npm install && npm run dev     # http://localhost:3000
```

To turn on Grok-written briefs, set `XAI_API_KEY` (and optionally `XAI_MODEL`) as environment variables. Locally that goes in `web/.env.local`; on Vercel, in the project settings.

---

Built by Demilade Kolawole-Jacobs · data: 10Alytics Hackathon (synthetic) · external: World Bank, WHO, Rizan et al. 2021, NHS Digital, US EPA

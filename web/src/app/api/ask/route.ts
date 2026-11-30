// "Ask EcoWard": a Grok analyst that answers questions using only EcoWard's own numbers.
// The whole fact base (findings, forecasts, scenario results, factors, reality check) is built
// here on the server from the same JSON the app uses, and the answer is streamed back as text.
import { regions, countries, insights, model, factors, reality, topPriority, growth } from "@/lib/data";
import { networkOutlook } from "@/components/Outlook";
import { scores, QUADRANTS, quadrantCounts } from "@/lib/score";
import { runScenario, DEFAULTS } from "@/lib/engine";

const MODEL = process.env.XAI_MODEL || "grok-4.7";
export const maxDuration = 60;

const r1 = (n: number) => Math.round(n * 10) / 10;

function factBase() {
  const F = insights.findings;
  const scen = (r: (typeof regions)[number]) => runScenario(r.beds, r.los, r.income, r.peer_los, DEFAULTS);
  const gap = regions.filter((r) => r.los_gap > 0);
  const tot = gap.reduce((s, r) => {
    const o = scen(r);
    return { bed_days: s.bed_days + o.released, patients: s.patients + o.extraPatients, t_out_of_incineration: s.t_out_of_incineration + o.movedOutHaz / 1000,
      t_recycled: s.t_recycled + o.recycled / 1000, t_co2e: s.t_co2e + o.co2Saved / 1000, usd: s.usd + o.costSaved };
  }, { bed_days: 0, patients: 0, t_out_of_incineration: 0, t_recycled: 0, t_co2e: 0, usd: 0 });

  const regionCsv = ["code,name,country,income,area,beds,wait_wks_2024Q4,wait_forecast_2025Q1,icu_pct,icu_forecast,ed_4hr_pct,los_days,peer_los,los_gap,readmit_pct,burnout,vacancy_pct,pressure_0_100,grade,box,waste_at_stake_t_qtr,recycling_potential_t_qtr",
    ...regions.map((r) => { const sc = scores[r.id]; return [r.code, r.name, r.country, r.income, r.area, Math.round(r.beds), r.wait, r.fc_wait, r.icu, r.fc_icu, r.ed, r.los, r.peer_los, r.los_gap, r.readmit, r.burnout, r.vacancy, r.pressure, sc.grade, QUADRANTS[sc.quadrant].label, Math.round(sc.wasteAtStakeT), Math.round(sc.recyclablePotentialT)].join(","); })].join("\n");
  const countryCsv = ["country,income,pressure,wait_forecast,wait_2019,wait_2024,icu_pre,icu_acute,los",
    ...countries.map((c) => [c.country, c.income, c.pressure, c.fc_wait, c.wait_2019, c.wait_2024, c.icu_pre, c.icu_acute, c.los].join(","))].join("\n");
  const top = topPriority.slice(0, 15).map((r) => {
    const o = scen(r);
    return `${r.name}: pressure ${r.pressure}, stay ${r.los}d vs peer ${r.peer_los}d → ${Math.round(o.released)} bed-days, ${Math.round(o.extraPatients)} extra patients, ${r1(o.movedOutHaz / 1000)} t out of incineration, ${r1(o.recycled / 1000)} t recycled, ${Math.round(o.co2Saved / 1000)} t CO2e, $${Math.round(o.costSaved)} disposal cost per quarter`;
  }).join("\n");
  const ev = model.eval.targets;
  const ol = networkOutlook(regions);
  const growthCsv = ["country,pop_growth_pct_per_yr_2020_24,age65_share_pct_now,age65_share_10y_ago",
    ...Object.values(growth).map((g) => [g.country, g.pop_growth_pct, g.age65_share_pct, g.age65_share_10y_ago].join(","))].join("\n");

  return `ABOUT: EcoWard is an AI planning tool for health authorities (10Alytics Hackathon 2026, Health track, SDG 12). Dataset: organisers' SYNTHETIC panel of 212 regions in 32 countries, quarterly 2018–2024. Forecasts are for 2025 Q1.

KEY FINDINGS (observed in the dataset):
- ICU occupancy pre-pandemic ${F.icu_pre_mean}% → acute ${F.icu_acute_mean}% (+10.1 pts). By country: ${JSON.stringify(F.icu_change_by_country)}
- ED within 4 hrs: pre-pandemic ${F.ed_pre_mean}%, lowest ${F.ed_low_value}% in ${F.ed_low_quarter} (recovery phase), ${F.ed_2024q4}% in 2024 Q4.
- Respiratory illness peaked ${F.resp_peak[1]}% in ${F.resp_peak[0]}, back in range by ${F.resp_return_quarter}.
- Elective waits ${F.wait_2019} wks (2019) → ${F.wait_2021} (2021), median rise +${F.wait_pct_change_median}%; only ${F.wait_similar_count}/32 countries within ±1 wk of the median change.
- Sweden, Norway, Denmark, Finland, Germany back to 2019 waits by 2024. UK still +7.7 wks vs 2019 (15.5 vs EU 11.5 in 2024).
- UK spends ~13.7% less per person than the EU average (avg $${F.spend_uk_avg} vs $${F.spend_eu_avg}); UK vacancy 12.9% vs EU 7.8%; burnout peaked 72.3 in 2022; vacancy–burnout r = 0.58.
- Recorded cancer incidence fell 11.3% in low-income countries (likely detection/registries).
- Average stay ranges 4.0 (Egypt) to 17.8 (South Korea) days, flat across phases; 102 of 212 regions stay longer than their income-group peer median.

AI MODEL (LightGBM, tested on 2023–2024 quarters it never saw): elective wait MAE ${ev.elective_wait_weeks.mae.lightgbm} weeks vs persistence ${ev.elective_wait_weeks.mae.persistence} and 4-quarter mean ${ev.elective_wait_weeks.mae.rolling_4q_mean} (${ev.elective_wait_weeks.lightgbm_vs_best_baseline_pct}% better). ICU MAE ${ev.icu_occupancy_pct.mae.lightgbm} pts vs ${ev.icu_occupancy_pct.mae.persistence}/${ev.icu_occupancy_pct.mae.rolling_4q_mean} (${ev.icu_occupancy_pct.lightgbm_vs_best_baseline_pct}% better, near the noise floor). 80% interval on wait forecasts: ${ev.elective_wait_weeks.interval_80[0]} to +${ev.elective_wait_weeks.interval_80[1]} weeks. Top wait drivers: last quarter's change in waits, then staff burnout. Drivers are signals, not causes.

PRESSURE SCORE (0–100, used to rank priority regions): a weighted percentile blend of the AI wait forecast (35%), AI ICU forecast (25%), observed ED 4-hr performance (20%, inverted) and observed staff burnout (20%). It is part forecast, part observed — call it a "forecast-based pressure score", not observed.

REALITY CHECK vs World Bank (real data, same 32 countries): ${Object.entries(reality.measures).map(([k, v]: [string, any]) => `${k} r=${v.pearson_r}, typical gap ${v.median_abs_pct_diff}%`).join("; ")}. The synthetic scenario ranks countries like reality.

SCENARIO METHOD (assumptions, not predictions): bed-days = beds × 75% occupancy × 91; waste = bed-days × WHO hazardous kg/bed-day ÷ 0.15. Cut stay 0.5 d (capped at peer median), freed beds treat backlog patients; hazardous share 30% → 15% (WHO); recycle 50% of the recyclable 25% of general waste. CO2e: incineration 1.074, energy-from-waste 0.172, recycling 0.021 kg/kg (Rizan et al. 2021). Cost: NHS £189/£129/£100 per t, USD at 1.27.
NETWORK TOTAL per quarter (102 over-staying regions): ${Math.round(tot.bed_days)} bed-days, ${Math.round(tot.patients)} extra patients, ${Math.round(tot.t_out_of_incineration)} t out of incineration, ${Math.round(tot.t_recycled)} t recycled, ${Math.round(tot.t_co2e)} t CO2e, $${Math.round(tot.usd)} disposal cost.
2030 OUTLOOK (all 212 regions; World Bank population growth 2020–24 average held flat to 2030; demand assumed to grow with population; ageing not modelled so conservative). Per quarter in 2030: patients ${Math.round(ol.patientsToday)} today → ${Math.round(ol.patients2030)}. Business as usual (today's stays, 30% hazardous, no recycling): ${Math.round(ol.bau.extraBeds)} new beds needed, ${Math.round(ol.bau.incineratedT)} t incinerated, 0 t recycled, ${ol.bau.kgPerPatient.toFixed(1)} kg waste/patient. EcoWard path (same plan as above): ${Math.round(ol.eco.extraBeds)} new beds, ${Math.round(ol.eco.incineratedT)} t incinerated (today ${Math.round(ol.todayIncineratedT)} t), ${Math.round(ol.eco.recycledT)} t recycled, ${ol.eco.kgPerPatient.toFixed(1)} kg/patient.
SCORECARDS (Dashboard → Scorecards tab): each region gets a grade A–F for bed-day efficiency = average stay ÷ income-group median stay (A ≤0.85, B ≤0.95, C ≤1.05, D ≤1.2, E ≤1.4, F above), one step lower if 30-day readmissions are >2 pts above peers (safety guardrail). Observed data. Each region also lands in a box: Act now (pressure ≥60 and stays above peers: ${quadrantCounts.act} regions), Fix capacity (pressure ≥60, stays efficient: ${quadrantCounts.capacity}), Green quick win (pressure <60, stays above peers: ${quadrantCounts.quick}), Monitor (${quadrantCounts.monitor}). Waste at stake = waste from closing the full stay gap to peers. Recycling potential is ASSUMED (50% capture of the recyclable 25%); there is NO measured recycling in the dataset, so regions are not graded on recycling — a monthly waste-audit feed would allow that.
HOW ECOWARD REDUCES WASTE (waste hierarchy): 1 Prevent: shorter avoidable stays mean fewer bed-days and less waste per patient, and freed beds absorb population growth. 2 Segregate: only truly hazardous waste (~15%, WHO) to incineration. 3 Recycle: capture recyclable general waste (packaging, cardboard, paper, clean rigid plastics, glass, metal; audits find 14–43% recyclable, we use 25%, capture 50%).
POPULATION BY COUNTRY (World Bank):
${growthCsv}

TOP PRIORITY REGIONS (scenario per quarter):
${top}

FACTORS:
${factors.map((f) => `${f.factor} [${f.income_group}] = ${f.value} ${f.unit} (${f.status}; ${f.source.slice(0, 90)})`).join("\n")}

COUNTRIES:
${countryCsv}

ALL REGIONS (2024 Q4 observed + 2025 Q1 forecast):
${regionCsv}`;
}

const SYSTEM = `You are "Ask EcoWard", the analyst inside EcoWard, speaking to a health authority board member.
Rules:
- Answer ONLY from the FACT BASE below. If something isn't there, say so plainly and suggest what data would answer it. Never invent numbers.
- Label numbers as observed, AI forecast, or scenario/assumed where it matters. Scenario results are conditional, not predictions.
- Be concise: at most ~140 words, short paragraphs or up to 5 bullets, plain text (no markdown headers, no bold, no tables).
- When useful, point the user to where in the app to look: Dashboard (map + priority list), Region deep-dive, Waste planner, How the AI works (model tab), Board insights, Data & sources.
- The data is synthetic (organisers' simulated scenario); mention it only if the question is about real-world claims.

FACT BASE:
`;

let cached: string | null = null;

export async function POST(req: Request) {
  const key = process.env.XAI_API_KEY;
  if (!key) return new Response("Ask EcoWard needs the Grok key, which isn't configured on this deployment.", { status: 503 });
  let body: { messages?: { role: string; content: string }[]; context?: string };
  try { body = await req.json(); } catch { return new Response("bad request", { status: 400 }); }
  const msgs = (body.messages || []).slice(-8)
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m) => ({ role: m.role, content: m.content.slice(0, 800) }));
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return new Response("bad request", { status: 400 });

  cached ??= factBase();
  const sys = SYSTEM + cached + (body.context ? `\n\nTHE USER IS CURRENTLY LOOKING AT: ${String(body.context).slice(0, 200)}` : "");

  const debug = new URL(req.url).searchParams.has("debug");
  const t0 = Date.now();
  const ms = () => `${((Date.now() - t0) / 1000).toFixed(1)}s`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 57000);
  const enc = new TextEncoder(), dec = new TextDecoder();

  // Respond straight away and stream Grok's answer into it as plain text.
  const stream = new ReadableStream({
    async start(controller) {
      const say = (s: string) => controller.enqueue(enc.encode(s));
      try {
        const up = await fetch("https://api.x.ai/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
          body: JSON.stringify({ model: MODEL, temperature: 0.2, max_tokens: 1200, stream: true, messages: [{ role: "system", content: sys }, ...msgs] }),
          signal: ctrl.signal,
        });
        if (debug) say(`[headers ${up.status} at ${ms()}, sys ${sys.length} chars]\n`);
        if (!up.ok || !up.body) {
          const detail = (await up.text()).slice(0, 300);
          console.error("xai ask error", up.status, detail);
          say(`Sorry, Grok returned an error (${up.status}).${debug ? " " + detail : ""}`);
          return;
        }
        const reader = up.body.getReader();
        let buf = "", first = true, sample = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() || "";
          for (const line of lines) {
            const l = line.trim();
            if (!l.startsWith("data:")) continue;
            const data = l.slice(5).trim();
            if (data === "[DONE]") continue;
            if (debug && sample < 2) { say(`[raw ${ms()}: ${data.slice(0, 220)}]\n`); sample++; }
            try {
              const delta = JSON.parse(data)?.choices?.[0]?.delta?.content;
              if (delta) {
                if (debug && first) say(`[first text at ${ms()}]\n`);
                first = false;
                say(delta);
              }
            } catch { /* partial line */ }
          }
        }
        if (debug) say(`\n[done at ${ms()}]`);
      } catch (e) {
        console.error("xai ask failed", e);
        say(`\nSorry, Grok took too long to answer (${(e as Error)?.name || "error"}). Try a shorter question.`);
      } finally {
        clearTimeout(timer);
        controller.close();
      }
    },
    cancel() { clearTimeout(timer); ctrl.abort(); },
  });
  return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" } });
}

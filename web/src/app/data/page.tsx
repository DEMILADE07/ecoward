"use client";
import Link from "next/link";
import { CartesianGrid, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import { Database, Globe2, Cpu, Recycle, ShieldCheck, ArrowRight, FlaskConical } from "lucide-react";
import { Footnote, Reveal } from "@/components/ui";
import { factors, reality, fmt } from "@/lib/data";

type Pt = { iso3: string; country: string; real: number; synthetic: number; year: number };

const MEASURES: { key: string; title: string; unit: string; d: number }[] = [
  { key: "beds_per_1000", title: "Hospital beds per 1,000 people", unit: "", d: 1 },
  { key: "health_spend_per_capita_usd", title: "Health spend per person (US$)", unit: "$", d: 0 },
  { key: "doctors_per_1000", title: "Doctors per 1,000 people", unit: "", d: 1 },
  { key: "nurses_per_1000", title: "Nurses & midwives per 1,000 people", unit: "", d: 1 },
];

const ORG = [
  ["fact_health_performance", "5,936 rows", "212 regions × 28 quarters: ICU, ED, waits, stay length, readmissions, disease, spend"],
  ["health_system", "212 rows", "Regions: population, hospitals, area type"],
  ["workforce", "1,484 rows", "Annual staff survey: doctors, nurses, vacancies, burnout"],
  ["country", "32 rows", "Income group, WHO region, EU/OECD, care model"],
  ["date", "28 rows", "Quarters 2018–2024 with pandemic phase"],
];
const EXT = [
  ["World Bank WDI: health system", "1,520 observations", "Real beds, health spend, doctors and nurses for all 32 countries. Used to validate the scenario."],
  ["World Bank WDI: population", "960 observations", "Population growth and the 65+ share per country. Drives the 2030 outlook."],
  ["WHO health-care waste fact sheet", "3 factors", "Hazardous kg per bed-day by income group; the 15% hazardous benchmark"],
  ["Rizan et al. 2021, J. Cleaner Production", "3 factors", "kg CO₂e per tonne for incineration, energy-from-waste and recycling"],
  ["NHS Digital disposal prices", "3 factors", "£ per tonne by waste route"],
  ["Hospital waste audits (McCabe 2024, McGain 2009)", "1 range", "Share of general waste that is recyclable (14–43%)"],
  ["US EPA", "1 factor", "t CO₂e per passenger car per year, to make tonnes relatable"],
];

function Scat({ m }: { m: (typeof MEASURES)[number] }) {
  const pts: Pt[] = reality.countries.filter((c: any) => c[m.key]).map((c: any) => ({ iso3: c.iso3, country: c.country, ...c[m.key] })); // eslint-disable-line @typescript-eslint/no-explicit-any
  const s = reality.measures[m.key];
  const raw = Math.max(...pts.flatMap((p) => [p.real, p.synthetic]));
  const mag = 10 ** Math.floor(Math.log10(raw));
  const max = [1, 2, 2.5, 5, 10].map((s) => s * mag).find((v) => v >= raw)!; // clean axis end
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold">{m.title}</h3>
        <span className="pill tag-obs shrink-0">r = {s.pearson_r.toFixed(2)}</span>
      </div>
      <p className="mt-1 text-[12px] text-muted">{s.n} countries · typical gap {s.median_abs_pct_diff}%</p>
      <div className="mt-2 h-[220px]">
        <ResponsiveContainer>
          <ScatterChart margin={{ top: 8, right: 12, bottom: 18, left: 0 }}>
            <CartesianGrid />
            <XAxis type="number" dataKey="real" domain={[0, max]} ticks={[0, max / 4, max / 2, (3 * max) / 4, max]} tickLine={false} tickFormatter={(v) => fmt(v, 0)}
              label={{ value: "World Bank (real)", position: "insideBottom", offset: -10, fill: "#93a89d", fontSize: 11 }} />
            <YAxis type="number" dataKey="synthetic" domain={[0, max]} ticks={[0, max / 4, max / 2, (3 * max) / 4, max]} tickLine={false} width={max >= 1000 ? 62 : 44} tickFormatter={(v) => fmt(v, 0)}
              label={{ value: "Organiser data", angle: -90, position: "insideLeft", offset: 4, fill: "#93a89d", fontSize: 11, dy: 40 }} />
            <ReferenceLine segment={[{ x: 0, y: 0 }, { x: max, y: max }]} stroke="#5d7268" strokeDasharray="4 4" />
            <Tooltip cursor={false} content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as Pt;
              return (
                <div className="rounded-xl border border-line bg-surface-2/95 px-3 py-2 text-xs shadow-2xl">
                  <div className="font-medium text-ink">{p.country}</div>
                  <div className="text-muted">World Bank ({p.year}): <b className="text-ink">{m.unit}{fmt(p.real, m.d)}</b></div>
                  <div className="text-muted">Organiser data: <b className="text-ink">{m.unit}{fmt(p.synthetic, m.d)}</b></div>
                </div>
              );
            }} />
            <Scatter isAnimationActive={false} data={pts} fill="#3ddc97" stroke="#06100c" strokeWidth={1.5} r={5} />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default function DataPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
      <div className="py-14">
        <div className="pill tag-obs">Data & sources · what EcoWard is built on</div>
        <h1 className="mt-4 max-w-3xl font-display text-4xl font-semibold tracking-tight sm:text-5xl">Their data for the system. <span className="text-gradient">Real-world data for the planet.</span></h1>
        <p className="mt-4 max-w-2xl text-muted">The organisers&apos; dataset tells us how hospitals perform. It has nothing on waste, carbon or cost, so EcoWard brings in published external benchmarks for those, and we checked the dataset against the World Bank before trusting it.</p>
      </div>

      {/* LINEAGE */}
      <Reveal>
        <section className="grid items-stretch gap-4 lg:grid-cols-[1fr_auto_1fr_auto_1fr]">
          <div className="card p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><Database size={16} className="text-mint" />Organiser dataset <span className="pill tag-obs ml-auto">5 tables</span></div>
            <ul className="space-y-2.5 text-[12.5px]">
              {ORG.map(([n, c, d]) => <li key={n}><div className="flex justify-between gap-2"><code className="text-ink">{n}</code><span className="text-faint">{c}</span></div><div className="text-muted">{d}</div></li>)}
            </ul>
          </div>
          <div className="hidden items-center text-faint lg:flex"><ArrowRight /></div>
          <div className="card glow flex flex-col p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><Cpu size={16} className="text-mint" />EcoWard engine</div>
            <ol className="space-y-3 text-[12.5px] text-muted">
              <li><b className="text-ink">1 · Clean & join</b> into a 5,936 × 51 panel with integrity checks (no duplicate quarters, every region maps to one country, survey joined without look-ahead).</li>
              <li><b className="text-ink">2 · Answer the brief</b>: every question, with a measured number.</li>
              <li><b className="text-ink">3 · Forecast & explain</b>: LightGBM per region, back-tested on 2023–24, explained with TreeSHAP.</li>
              <li><b className="text-ink">4 · Plan</b>: bed-days → waste → CO₂e and cost, using the external factors.</li>
              <li><b className="text-ink">5 · Look ahead</b>: World Bank population growth carried to 2030, business as usual vs the EcoWard plan.</li>
            </ol>
            <Link href="/dashboard" className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-medium text-mint">See it in the dashboard <ArrowRight size={14} /></Link>
          </div>
          <div className="hidden items-center text-faint lg:flex"><ArrowRight className="rotate-180" /></div>
          <div className="card p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><Globe2 size={16} className="text-sky" />External data <span className="pill tag-ai ml-auto">7 sources</span></div>
            <ul className="space-y-2.5 text-[12.5px]">
              {EXT.map(([n, c, d]) => <li key={n}><div className="flex justify-between gap-2"><span className="text-ink">{n}</span><span className="shrink-0 text-faint">{c}</span></div><div className="text-muted">{d}</div></li>)}
            </ul>
          </div>
        </section>
      </Reveal>

      {/* REALITY CHECK */}
      <Reveal>
        <section className="grid gap-6 border-t border-line py-14 mt-14 lg:grid-cols-[320px_1fr]">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[.2em] text-mint">Reality check</div>
            <h2 className="mt-2 font-display text-2xl font-semibold leading-tight tracking-tight">Is the scenario anchored in the real world?</h2>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-muted">
              <p>The dataset is synthetic, so before recommending anything we pulled the World Bank&apos;s figures for the same 32 countries and compared them.</p>
              <p>They line up closely: <b className="text-ink">correlations of 0.97–0.99</b> on beds, spending, doctors and nurses, with typical gaps of 5–13%. Countries rank the same way they do in reality, so a plan built here transfers to real data.</p>
              <p className="flex gap-2 text-[12.5px]"><FlaskConical size={15} className="mt-0.5 shrink-0 text-sky" />Each dot is a country. On the dashed line, the dataset matches the World Bank exactly. Hover for values.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">{MEASURES.map((m) => <Scat key={m.key} m={m} />)}</div>
        </section>
      </Reveal>

      {/* FACTORS */}
      <Reveal>
        <section className="grid gap-6 border-t border-line py-14 lg:grid-cols-[320px_1fr]">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[.2em] text-mint">The waste side</div>
            <h2 className="mt-2 font-display text-2xl font-semibold leading-tight tracking-tight">Every factor, its value and where it came from</h2>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-muted">
              <p className="flex gap-2"><Recycle size={15} className="mt-0.5 shrink-0 text-mint" />Hazardous waste goes to high-temperature incineration (1,074 kg CO₂e/t). General waste goes to energy-from-waste (172 kg/t). Recycling costs 21 kg/t. That 50-fold gap is why segregation matters.</p>
              <p className="flex gap-2"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-mint" />Only two values aren&apos;t directly published: the middle-income waste rates, interpolated between WHO&apos;s high- and low-income figures, and bed occupancy, which is a slider in the planner.</p>
            </div>
          </div>
          <div className="card overflow-x-auto p-5">
            <table className="w-full min-w-[640px] text-left text-[12.5px]">
              <thead className="text-muted"><tr><th className="py-2 pr-3 font-medium">Factor</th><th className="pr-3 font-medium">Applies to</th><th className="pr-3 font-medium">Value</th><th className="pr-3 font-medium">Status</th><th className="font-medium">Source</th></tr></thead>
              <tbody>{factors.map((f, i) => (
                <tr key={i} className="border-t border-line align-top">
                  <td className="py-2 pr-3 text-ink">{f.factor.replaceAll("_", " ")}</td>
                  <td className="pr-3 text-muted">{f.income_group}</td>
                  <td className="whitespace-nowrap pr-3 text-ink">{f.value} <span className="text-faint">{f.unit}</span></td>
                  <td className="pr-3"><span className={`pill ${String(f.status).startsWith("sourced") ? "tag-obs" : "tag-ass"}`}>{f.status}</span></td>
                  <td className="py-2 text-muted">{f.source}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      </Reveal>
      <Footnote extra={`World Bank values are each country's latest year up to 2024. Organiser values are the mean of a country's regions in the matching year (2024 if the World Bank year is later). Pulled by src/external/world_bank.py.`} />
    </main>
  );
}

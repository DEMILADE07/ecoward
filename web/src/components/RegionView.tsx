"use client";
import { useMemo, useState } from "react";
import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis, ErrorBar, Scatter } from "recharts";
import { ChartTip, Footnote, Kpi, Tag } from "./ui";
import { drivers, regions, series, fmt, signed, type Region } from "@/lib/data";

const METRICS = [
  { k: "wait", label: "Elective wait", unit: " wks", fc: true },
  { k: "icu", label: "ICU occupancy", unit: "%", fc: true },
  { k: "ed", label: "ED within 4 hrs", unit: "%", fc: false },
  { k: "los", label: "Length of stay", unit: " d", fc: false },
] as const;

export default function RegionView({ r }: { r: Region }) {
  const [m, setM] = useState<(typeof METRICS)[number]>(METRICS[0]);
  const [tgt, setTgt] = useState<"wait" | "icu">("wait");

  const data = useMemo(() => {
    const peers = regions.filter((x) => x.iso3 === r.iso3).map((x) => series.regions[x.id][m.k]);
    const rows = series.quarters.map((q, i) => ({
      q, region: series.regions[r.id][m.k][i],
      country: peers.reduce((s, p) => s + p[i], 0) / peers.length,
    })) as any[]; // eslint-disable-line @typescript-eslint/no-explicit-any
    if (m.fc) {
      const fc = m.k === "wait" ? r.fc_wait : r.fc_icu, lo = m.k === "wait" ? r.fc_wait_lo : r.fc_icu_lo, hi = m.k === "wait" ? r.fc_wait_hi : r.fc_icu_hi;
      rows[rows.length - 1].fcLine = rows[rows.length - 1].region;
      rows.push({ q: "2025 Q1", fcLine: fc, fc, err: [fc - lo, hi - fc] });
    }
    return rows;
  }, [r, m]);

  const pretty = (n: string) => n.replace(/^icu occupancy pct/, "ICU occupancy").replace(/^ed 4hr pct/, "ED 4-hr %").replace(/^elective wait weeks/, "Elective wait")
    .replace(/^excess mortality per 100k/, "Excess mortality").replace(/^respiratory illness pct/, "Respiratory illness").replace(/^avg length of stay days/, "Length of stay")
    .replace(/^readmission 30d pct/, "Readmissions").replace(/^beds per 1000/, "Beds/1,000").replace(/^burnout index/, "Staff burnout").replace(/^vacancy rate pct/, "Vacancy rate")
    .replace(/^nurses per 1000/, "Nurses/1,000").replace(/^doctors per 1000/, "Doctors/1,000").replace(" (latest staff survey)", " (survey)");
  const drv = drivers[r.id][tgt].slice().reverse().map(([name, v]) => ({ name: pretty(name), v }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-xs text-muted">{r.code} · {r.country} · {r.area} · {fmt(r.pop_k)}k people · {r.hospitals} hospitals · ~{fmt(r.beds)} beds</div>
          <h2 className="font-display text-2xl font-semibold tracking-tight">{r.name}</h2>
        </div>
        <div className="rounded-xl border border-coral/30 bg-coral/10 px-4 py-2 text-right">
          <div className="text-[11px] text-muted">Pressure score</div>
          <div className="font-display text-2xl font-semibold text-coral">{r.pressure}<span className="text-sm text-muted">/100</span></div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label="Elective wait → 2025 Q1" tag="ai" value={`${r.fc_wait.toFixed(1)} wks`} sub={`${signed(r.fc_wait - r.wait)} vs now · 80%: ${r.fc_wait_lo.toFixed(1)}–${r.fc_wait_hi.toFixed(1)}`} />
        <Kpi label="ICU → 2025 Q1" tag="ai" value={`${r.fc_icu.toFixed(1)}%`} sub={`${signed(r.fc_icu - r.icu)} pts vs now`} />
        <Kpi label="Length of stay" tag="obs" value={`${r.los.toFixed(1)} d`} sub={`${signed(r.los_gap)} d vs peer ${r.peer_los.toFixed(1)}`} tone={r.los_gap > 0 ? "amber" : "mint"} />
        <Kpi label="30-day readmissions" tag="obs" value={`${r.readmit.toFixed(1)}%`} sub="quality guardrail" />
        <Kpi label="Staff burnout (2024)" tag="obs" value={r.burnout.toFixed(1)} sub={`vacancies ${r.vacancy.toFixed(1)}%`} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1 rounded-xl bg-white/5 p-1">
              {METRICS.map((x) => (
                <button key={x.k} onClick={() => setM(x)} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${m.k === x.k ? "bg-surface-2 text-ink shadow" : "text-muted hover:text-ink"}`}>{x.label}</button>
              ))}
            </div>
            <div className="flex items-center gap-3 text-[11px] text-muted">
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-ink" />This region</span>
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 border-t border-dashed border-muted" />{r.country} avg</span>
              {m.fc && <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-mint" />AI forecast</span>}
            </div>
          </div>
          <div className="h-[320px]">
            <ResponsiveContainer>
              <ComposedChart data={data} margin={{ top: 10, right: 28, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} />
                <ReferenceArea x1="2020 Q2" x2="2021 Q3" fill="#f26b5b" fillOpacity={0.06} label={{ value: "Acute", position: "insideTopLeft", fill: "#93a89d", fontSize: 10 }} />
                <ReferenceArea x1="2021 Q4" x2="2022 Q4" fill="#f2b33d" fillOpacity={0.05} label={{ value: "Recovery", position: "insideTopLeft", fill: "#93a89d", fontSize: 10 }} />
                <XAxis dataKey="q" interval={3} stroke="#33443c" tickLine={false} />
                <YAxis stroke="#33443c" tickLine={false} width={40} domain={["auto", "auto"]} />
                <Tooltip content={<ChartTip unit={m.unit} />} />
                <Line isAnimationActive={false} dataKey="country" name={`${r.country} avg`} stroke="#93a89d" strokeDasharray="4 4" strokeWidth={1.5} dot={false} />
                <Area isAnimationActive={false} dataKey="region" name="This region" stroke="#e9f3ee" strokeWidth={2} fill="#e9f3ee" fillOpacity={0.04} dot={false} />
                {m.fc && <Line isAnimationActive={false} dataKey="fcLine" name="AI forecast" stroke="#3ddc97" strokeWidth={2} strokeDasharray="5 4" dot={false} />}
                {m.fc && (
                  <Scatter isAnimationActive={false} dataKey="fc" name="2025 Q1 forecast" fill="#3ddc97">
                    <ErrorBar dataKey="err" width={8} strokeWidth={2} stroke="#3ddc97" direction="y" />
                  </Scatter>
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <Footnote extra={m.fc ? "Forecast whisker = 80% range from back-test errors." : ""} />
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold">Why the AI expects this</h3>
            <div className="flex gap-1 rounded-lg bg-white/5 p-0.5 text-[11px]">
              {(["wait", "icu"] as const).map((t) => (
                <button key={t} onClick={() => setTgt(t)} className={`rounded-md px-2 py-1 ${tgt === t ? "bg-surface-2 text-ink" : "text-muted"}`}>{t === "wait" ? "Wait" : "ICU"}</button>
              ))}
            </div>
          </div>
          <p className="mb-2 text-xs text-muted">Each bar is one signal: how many weeks it adds or takes away from the forecast. Top signals pushing it up <span className="text-coral">■</span> or down <span className="text-mint">■</span> (TreeSHAP, {tgt === "wait" ? "weeks" : "pts"}).</p>
          <div className="h-[260px]">
            <ResponsiveContainer>
              <BarChart data={drv} layout="vertical" margin={{ left: 8, right: 16 }}>
                <XAxis type="number" stroke="#33443c" tickLine={false} />
                <YAxis type="category" dataKey="name" width={170} tick={{ fontSize: 10.5, fill: "#93a89d" }} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: "rgb(255 255 255 / .04)" }} content={<ChartTip />} />
                <Bar isAnimationActive={false} dataKey="v" name="Push" radius={4} barSize={14}>
                  {drv.map((d) => <Cell key={d.name} fill={d.v > 0 ? "#f26b5b" : "#3ddc97"} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] leading-relaxed text-faint">Shows what the model relied on — not proven causes. Validate locally before acting.</p>
        </div>
      </div>
      <div className="card flex flex-wrap items-center gap-x-8 gap-y-2 p-4 text-sm">
        <Tag kind="obs" />
        <span className="text-muted">Workforce: <b className="text-ink">{r.nurses.toFixed(1)}</b> nurses & <b className="text-ink">{r.doctors.toFixed(1)}</b> doctors per 1,000</span>
        <span className="text-muted">ED within 4 hrs: <b className="text-ink">{r.ed.toFixed(1)}%</b></span>
        <span className="text-muted">Spend: <b className="text-ink">${fmt(r.spend)}</b> per person</span>
        <span className="text-muted">Beds: <b className="text-ink">{r.beds_per_1000.toFixed(2)}</b> per 1,000</span>
      </div>
    </div>
  );
}

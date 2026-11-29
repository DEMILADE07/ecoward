"use client";
import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList } from "recharts";
import { Sparkles, Download, Copy, Check, Info, Leaf, Coins } from "lucide-react";
import { ChartTip, Footnote, Kpi, Tag } from "./ui";
import { runScenario, DEFAULTS, type Assumptions } from "@/lib/engine";
import { drivers, factors, fmt, FOOTER, type Region } from "@/lib/data";

function Slider({ label, value, min, max, step, onChange, fmtV, hint }:
  { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; fmtV: (v: number) => string; hint?: string }) {
  return (
    <label className="block">
      <div className="flex items-center justify-between text-[13px]"><span className="text-muted">{label}</span><span className="font-display font-semibold text-ink">{fmtV(value)}</span></div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1.5" />
      {hint && <div className="text-[11px] text-faint">{hint}</div>}
    </label>
  );
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

export default function Planner({ r }: { r: Region }) {
  const [a, setA] = useState<Assumptions>({ ...DEFAULTS, losReduction: Math.min(0.5, Math.max(r.los_gap, 0)) });
  useEffect(() => setA((p) => ({ ...p, losReduction: Math.min(0.5, Math.max(r.los_gap, 0)) })), [r.id, r.los_gap]);
  const set = (k: keyof Assumptions) => (v: number | boolean) => setA((p) => ({ ...p, [k]: v }));
  const o = useMemo(() => runScenario(r.beds, r.los, r.income, r.peer_los, a), [r, a]);

  const chart = [
    { name: "Today", Hazardous: o.streams.before.hazardous, General: o.streams.before.general, Recycled: o.streams.before.recycled },
    { name: "With EcoWard plan", Hazardous: o.streams.after.hazardous, General: o.streams.after.general, Recycled: o.streams.after.recycled },
  ];

  const brief = `ECOWARD ACTION BRIEF — ${r.name} (${r.country}) · planning for 2025 Q1

1. WHAT THE DATA SHOW (observed, 2024 Q4)
• Elective wait ${r.wait.toFixed(1)} wks · ICU occupancy ${r.icu.toFixed(1)}% · ED within 4 hrs ${r.ed.toFixed(1)}%
• Average stay ${r.los.toFixed(1)} days vs ${r.peer_los.toFixed(1)} for ${r.income.toLowerCase()} peers (${r.los_gap > 0 ? "+" : ""}${r.los_gap.toFixed(1)} d)
• 30-day readmissions ${r.readmit.toFixed(1)}% · staff burnout ${r.burnout.toFixed(1)} · vacancies ${r.vacancy.toFixed(1)}%

2. WHAT THE AI PREDICTS (2025 Q1)
• Elective wait ${r.fc_wait.toFixed(1)} wks (80% range ${r.fc_wait_lo.toFixed(1)}–${r.fc_wait_hi.toFixed(1)}) · ICU ${r.fc_icu.toFixed(1)}%
• Pressure score ${r.pressure}/100 — ${r.pressure >= 60 ? "HIGH: prioritise this quarter" : r.pressure >= 40 ? "MODERATE: monitor" : "LOW"}

3. RECOMMENDED PLAN (scenario, per quarter)
${r.los_gap > 0
    ? `• Prevent: review discharge pathways to cut avoidable stay by ${a.losReduction.toFixed(1)} d → ${fmt(o.released)} bed-days released, ${a.reuse ? `≈${fmt(o.extraPatients)} extra patients treated from the backlog without new beds` : `≈${fmt(o.avoided / 1000, 1)} t waste avoided`}.`
    : "• Prevent: stays already at/below peers — no LOS action indicated; focus on waste streams."}
• Segregate: bring hazardous share from ${pct(a.currentHaz)} to ${pct(a.targetHaz)} (WHO benchmark) → ${fmt(o.movedOutHaz / 1000, 1)} t moved out of incineration.
• Recycle: capture ${pct(a.capture)} of recyclable general waste → ${fmt(o.recycled / 1000, 1)} t recycled.
• Waste per patient: ${o.perPatientBefore.toFixed(1)} → ${o.perPatientAfter.toFixed(1)} kg.
• Impact: ≈${fmt(o.co2Saved / 1000)} t CO₂e and ≈$${fmt(o.costSaved)} disposal cost saved per quarter (Rizan 2021 factors, NHS prices).

4. GUARDRAILS & WHAT TO VALIDATE LOCALLY
• Track 30-day readmissions monthly; halt LOS actions if they rise.
• Confirm actual admissions, bed occupancy (assumed ${pct(a.occupancy)}), and run a waste audit before committing targets.
• Forecast drivers are model signals, not proven causes.

${FOOTER}`;

  const [shown, setShown] = useState("");
  const [text, setText] = useState("");
  const [gen, setGen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState<"grok" | "template" | null>(null);
  const [copied, setCopied] = useState(false);
  const [stale, setStale] = useState(false);
  useEffect(() => { setShown(""); setText(""); setGen(false); setSource(null); }, [r.id]);
  useEffect(() => { if (gen) setStale(true); }, [a]); // eslint-disable-line react-hooks/exhaustive-deps

  const typeOut = (t: string) => {
    let i = 0;
    const id = setInterval(() => { i += 9; setShown(t.slice(0, i)); if (i >= t.length) clearInterval(id); }, 14);
  };
  const generate = async () => {
    setGen(true); setShown(""); setLoading(true); setStale(false);
    const facts = {
      region: r.name, country: r.country, income_group: r.income,
      observed_2024Q4: { elective_wait_weeks: r.wait, icu_occupancy_pct: r.icu, ed_4hr_pct: r.ed, avg_length_of_stay_days: r.los,
        peer_median_los_days: r.peer_los, readmission_30d_pct: r.readmit, staff_burnout_index: r.burnout, vacancy_rate_pct: r.vacancy },
      ai_forecast_2025Q1: { elective_wait_weeks: r.fc_wait, wait_80pct_range: [r.fc_wait_lo, r.fc_wait_hi], icu_occupancy_pct: r.fc_icu, pressure_score_0_100: r.pressure,
        top_wait_forecast_drivers: drivers[r.id]?.wait.slice(0, 3).map(([n, v]) => `${n} (${v > 0 ? "pushes up" : "pushes down"})`) },
      scenario_per_quarter_assumed: { los_cut_days: a.losReduction, general_bed_occupancy: a.occupancy, freed_beds_used_for_backlog: a.reuse,
        hazardous_share_now: a.currentHaz, hazardous_share_target: a.targetHaz, recycling_capture: a.capture },
      scenario_results_per_quarter: { bed_days_released: Math.round(o.released), extra_patients_if_reused: Math.round(o.extraPatients),
        waste_avoided_tonnes_if_not_reused: +(o.avoided / 1000).toFixed(1), tonnes_moved_out_of_incineration: +(o.movedOutHaz / 1000).toFixed(1),
        tonnes_recycled: +(o.recycled / 1000).toFixed(1), co2e_tonnes_avoided: Math.round(o.co2Saved / 1000), disposal_cost_saved_usd: Math.round(o.costSaved), waste_kg_per_patient_before: +o.perPatientBefore.toFixed(1), waste_kg_per_patient_after: +o.perPatientAfter.toFixed(1) },
      los_lever_indicated: r.los_gap > 0,
    };
    let t = brief, src: "grok" | "template" = "template";
    try {
      const res = await fetch("/api/brief", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(facts) });
      if (res.ok) { const j = await res.json(); if (j.text) { t = `ECOWARD ACTION BRIEF — ${r.name} (${r.country})\n\n${j.text.trim()}`; src = "grok"; } }
    } catch { /* fall back to template */ }
    setLoading(false); setText(t); setSource(src); typeOut(t);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight">Plan: more care, less waste</h2>
          <p className="text-sm text-muted">{r.name} · quarterly scenario. Beds & stay length <Tag kind="obs" /> · every slider <Tag kind="ass" /></p>
        </div>
      </div>
      <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
        <div className="card space-y-5 p-5">
          <div>
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><span className="grid h-6 w-6 place-items-center rounded-md bg-mint/15 text-xs text-mint">A</span>Prevent — avoidable bed-days</div>
            {r.los_gap <= 0 && <div className="mb-3 flex gap-2 rounded-lg bg-sky/10 p-2.5 text-[12px] text-[#9cc8f7]"><Info size={14} className="mt-0.5 shrink-0" />Stays are already at/below peers — the LOS lever isn't indicated here.</div>}
            <div className="space-y-4">
              <Slider label="Cut average stay by" value={a.losReduction} min={0} max={2} step={0.1} onChange={set("losReduction")} fmtV={(v) => `${v.toFixed(1)} d`} hint={`Capped at peer median ${r.peer_los.toFixed(1)} d`} />
              <Slider label="General bed occupancy" value={a.occupancy} min={0.5} max={0.95} step={0.01} onChange={set("occupancy")} fmtV={pct} hint="Not in the dataset (only ICU) — set locally" />
              <div className="flex rounded-xl bg-white/5 p-1 text-xs">
                {[true, false].map((v) => (
                  <button key={String(v)} onClick={() => set("reuse")(v)} className={`flex-1 rounded-lg px-2 py-2 font-medium ${a.reuse === v ? "bg-mint text-bg shadow" : "text-muted hover:text-ink"}`}>
                    {v ? "Treat backlog with freed beds" : "Bank the saving"}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="border-t border-line pt-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><span className="grid h-6 w-6 place-items-center rounded-md bg-mint/15 text-xs text-mint">B</span>Segregate & recycle</div>
            <div className="space-y-4">
              <Slider label="Waste currently sent as hazardous" value={a.currentHaz} min={0.15} max={0.6} step={0.01} onChange={set("currentHaz")} fmtV={pct} hint="WHO: only ~15% is truly hazardous" />
              <Slider label="Recycling capture rate" value={a.capture} min={0} max={1} step={0.05} onChange={set("capture")} fmtV={pct} />
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Bed-days released / qtr" value={fmt(o.released)} tone="mint" />
            {a.reuse
              ? <Kpi label="Extra patients treated" value={fmt(o.extraPatients)} sub="from the elective backlog" tone="mint" />
              : <Kpi label="Waste avoided" value={`${fmt(o.avoided / 1000, 1)} t`} sub="capacity not reused" tone="mint" />}
            <Kpi label="Out of incineration" value={`${fmt(o.movedOutHaz / 1000, 1)} t`} sub="better segregation" tone="mint" />
            <Kpi label="Recycled instead of burned" value={`${fmt(o.recycled / 1000, 1)} t`} sub="eligible general waste" tone="mint" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="card flex items-center gap-4 p-4">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-mint/15 text-mint"><Leaf size={20} /></div>
              <div><div className="text-[12px] text-muted">CO₂e avoided per quarter <span className="pill tag-obs ml-1">Sourced factors</span></div>
                <div className="font-display text-2xl font-semibold">{fmt(o.co2Saved / 1000, 0)} t <span className="text-sm font-normal text-muted">≈ {fmt(o.carsEquivalent)} cars off the road for a year</span></div></div>
            </div>
            <div className="card flex items-center gap-4 p-4">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky/15 text-sky"><Coins size={20} /></div>
              <div><div className="text-[12px] text-muted">Disposal cost saved per quarter <span className="pill tag-obs ml-1">NHS prices</span></div>
                <div className="font-display text-2xl font-semibold">${fmt(o.costSaved)} <span className="text-sm font-normal text-muted">≈ ${fmt(o.costSaved * 4)} a year</span></div></div>
            </div>
          </div>
          <div className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold">Where the waste goes (tonnes / quarter)</h3>
              <div className="flex gap-3 text-[11px] text-muted">
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-coral" />Hazardous → incineration</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#5d7268]" />General → energy from waste</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-mint" />Recycled</span>
              </div>
            </div>
            <div className="h-[230px]">
              <ResponsiveContainer>
                <BarChart data={chart} layout="vertical" margin={{ top: 10, right: 40, left: 10 }} barSize={38}>
                  <CartesianGrid horizontal={false} />
                  <XAxis type="number" stroke="#33443c" tickLine={false} />
                  <YAxis type="category" dataKey="name" width={120} tickLine={false} axisLine={false} />
                  <Tooltip cursor={{ fill: "rgb(255 255 255 / .03)" }} content={<ChartTip unit=" t" />} />
                  <Bar isAnimationActive={false} dataKey="Hazardous" stackId="s" fill="#f26b5b" stroke="#06100c" strokeWidth={2} />
                  <Bar isAnimationActive={false} dataKey="General" stackId="s" fill="#5d7268" stroke="#06100c" strokeWidth={2} />
                  <Bar isAnimationActive={false} dataKey="Recycled" stackId="s" fill="#3ddc97" stroke="#06100c" strokeWidth={2} radius={[0, 4, 4, 0]}>
                    <LabelList dataKey="Recycled" position="right" formatter={(v: any) => (v > 0 ? `${fmt(v, 0)} t recycled` : "")} fill="#93a89d" fontSize={11} /> {/* eslint-disable-line @typescript-eslint/no-explicit-any */}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="text-[12px] text-muted">Waste per patient: <b className="text-ink">{o.perPatientBefore.toFixed(1)} kg → {o.perPatientAfter.toFixed(1)} kg</b>. Recycling applies only to waste left after prevention — nothing is counted twice.</p>
            <Footnote extra="CO₂e: Rizan et al. 2021 (J Cleaner Production) per-stream factors. Cost: NHS disposal prices, shown in USD. Both are UK benchmarks applied internationally." />
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-5">
          <div className="flex items-center gap-2"><Sparkles size={18} className="text-mint" /><h3 className="font-display text-lg font-semibold">Board action brief</h3>
            {source === "grok" && <span className="pill tag-ai">Written by Grok from EcoWard's numbers</span>}
            {source === "template" && <span className="pill tag-obs">Data-driven template</span>}
            {stale && gen && <span className="pill tag-ass">Assumptions changed — regenerate</span>}</div>
          <div className="flex gap-2">
            <button onClick={generate} disabled={loading} className="inline-flex items-center gap-2 rounded-xl bg-mint px-4 py-2 text-sm font-semibold text-bg hover:bg-[#5ef0b0] disabled:opacity-60"><Sparkles size={15} className={loading ? "animate-spin" : ""} />{loading ? "Writing…" : gen ? "Regenerate" : "Generate brief"}</button>
            {text && <>
              <button onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-sm">{copied ? <Check size={15} /> : <Copy size={15} />}Copy</button>
              <a href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`} download={`EcoWard_${r.code}_brief.txt`} className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-sm"><Download size={15} />Download</a>
            </>}
          </div>
        </div>
        <pre className="min-h-[120px] whitespace-pre-wrap p-5 font-mono text-[12.5px] leading-relaxed text-ink/90">
          {!gen && <span className="text-faint">Generate a brief that separates what the data show, what the AI predicts, what the plan assumes, and what must be validated locally.</span>}
          {loading && <span className="text-muted">Reading the forecast, drivers and scenario…</span>}
          {gen && !loading && shown}
          {gen && (loading || shown.length < text.length) && <span className="ml-0.5 inline-block h-4 w-2 animate-pulse bg-mint align-middle" />}
        </pre>
      </div>

      <details className="card p-5 text-sm">
        <summary className="cursor-pointer font-medium">Assumptions & sources</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-[12px]">
            <thead className="text-muted"><tr><th className="py-1 pr-3">Factor</th><th className="pr-3">Group</th><th className="pr-3">Value</th><th className="pr-3">Status</th><th>Source</th></tr></thead>
            <tbody>{factors.map((f, i) => (
              <tr key={i} className="border-t border-line"><td className="py-1.5 pr-3">{f.factor}</td><td className="pr-3 text-muted">{f.income_group}</td><td className="pr-3">{f.value} {f.unit}</td>
                <td className="pr-3"><span className={`pill ${String(f.status).startsWith("sourced") ? "tag-obs" : "tag-ass"}`}>{f.status}</span></td><td className="text-muted">{f.source}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

"use client";
import { useMemo, useState } from "react";
import { CartesianGrid, ReferenceArea, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, Cell } from "recharts";
import { ShieldCheck, ShieldAlert, Recycle, TrendingUp, Trash2, Activity, ClipboardList, ArrowUpDown } from "lucide-react";
import { Footnote, Tag } from "./ui";
import { regions, fmt, type Region } from "@/lib/data";
import { scores, QUADRANTS, quadrantCounts, GRADE_COLOR, HIGH_PRESSURE, type Quadrant } from "@/lib/score";

const QK = Object.keys(QUADRANTS) as Quadrant[];

export function QuadrantChart({ sel, setSel, filter, height = 380 }: { sel: Region; setSel: (id: number) => void; filter?: Quadrant | null; height?: number }) {
  const pts = regions.map((r) => {
    const s = scores[r.id];
    return { id: r.id, name: r.name, x: s.kgPerPatient - s.kgPerPatientPeer, y: r.pressure, q: s.quadrant, grade: s.grade };
  });
  const xMax = Math.ceil(Math.max(...pts.map((p) => Math.abs(p.x))) / 5) * 5;
  return (
    <div style={{ height }}>
      <ResponsiveContainer>
        <ScatterChart margin={{ top: 10, right: 14, bottom: 26, left: 0 }}>
          <CartesianGrid />
          <ReferenceArea x1={0} x2={xMax} y1={HIGH_PRESSURE} y2={100} fill="#f26b5b" fillOpacity={0.05} stroke="none" label={{ value: "ACT NOW", position: "insideTopRight", fill: "#f26b5b", fontSize: 11, fontWeight: 600 }} />
          <ReferenceArea x1={-xMax} x2={0} y1={HIGH_PRESSURE} y2={100} fill="#f2b33d" fillOpacity={0.04} stroke="none" label={{ value: "FIX CAPACITY", position: "insideTopLeft", fill: "#f2b33d", fontSize: 11, fontWeight: 600 }} />
          <ReferenceArea x1={0} x2={xMax} y1={0} y2={HIGH_PRESSURE} fill="#3ddc97" fillOpacity={0.035} stroke="none" label={{ value: "GREEN QUICK WIN", position: "insideBottomRight", fill: "#3ddc97", fontSize: 11, fontWeight: 600 }} />
          <ReferenceArea x1={-xMax} x2={0} y1={0} y2={HIGH_PRESSURE} fill="#5d7268" fillOpacity={0.03} stroke="none" label={{ value: "MONITOR", position: "insideBottomLeft", fill: "#93a89d", fontSize: 11, fontWeight: 600 }} />
          <XAxis type="number" dataKey="x" domain={[-xMax, xMax]} tickLine={false} stroke="#33443c" unit=" kg"
            label={{ value: "Waste per patient vs income-group peers (kg)  →  more waste", position: "insideBottom", offset: -16, fill: "#93a89d", fontSize: 11 }} />
          <YAxis type="number" dataKey="y" domain={[0, 100]} ticks={[0, 20, 40, 60, 80, 100]} tickLine={false} stroke="#33443c" width={40}
            label={{ value: "Pressure (0–100)", angle: -90, position: "insideLeft", offset: 8, fill: "#93a89d", fontSize: 11, dy: 50 }} />
          <ReferenceLine x={0} stroke="#5d7268" strokeDasharray="3 3" />
          <ReferenceLine y={HIGH_PRESSURE} stroke="#5d7268" strokeDasharray="3 3" />
          <Tooltip cursor={false} content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const p = payload[0].payload as (typeof pts)[number];
            const r = regions.find((x) => x.id === p.id)!;
            return <div className="rounded-xl border border-line bg-surface-2/95 px-3 py-2 text-xs shadow-2xl">
              <div className="font-semibold">{p.name} <span style={{ color: GRADE_COLOR[p.grade] }}>· grade {p.grade}</span></div>
              <div style={{ color: QUADRANTS[p.q].color }}>{QUADRANTS[p.q].label}</div>
              <div className="text-muted">Pressure <b className="text-ink">{p.y}</b> · stay {r.los.toFixed(1)} d (peers {r.peer_los.toFixed(1)})</div>
              <div className="text-muted">{p.x >= 0 ? "+" : "−"}{Math.abs(p.x).toFixed(1)} kg waste per patient vs peers</div>
            </div>;
          }} />
          <Scatter data={pts} isAnimationActive={false} onClick={(d: any) => setSel(d.id)} className="cursor-pointer"> {/* eslint-disable-line @typescript-eslint/no-explicit-any */}
            {pts.map((p) => {
              const on = p.id === sel.id, dim = filter && p.q !== filter;
              return <Cell key={p.id} fill={QUADRANTS[p.q].color} fillOpacity={dim ? 0.12 : on ? 1 : 0.85}
                stroke={on ? "#e9f3ee" : "#06100c"} strokeWidth={on ? 3 : 1.5} r={on ? 9 : 5} />;
            })}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}

function Row({ icon: I, label, value, sub, tag, tone }: { icon: typeof Activity; label: string; value: React.ReactNode; sub?: React.ReactNode; tag: "obs" | "ai" | "ass"; tone?: string }) {
  return (
    <div className="flex gap-3 border-t border-line py-3 first:border-t-0">
      <I size={16} className={`mt-0.5 shrink-0 ${tone ?? "text-muted"}`} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2 text-[12px] text-muted">{label}<Tag kind={tag} /></div>
        <div className="font-display text-[17px] font-semibold text-ink">{value}</div>
        {sub && <div className="text-[11.5px] text-muted">{sub}</div>}
      </div>
    </div>
  );
}

export function ScoreCard({ r }: { r: Region }) {
  const s = scores[r.id];
  const q = QUADRANTS[s.quadrant];
  return (
    <div className="card p-5">
      <div className="flex items-start gap-4">
        <div className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-2xl font-display text-[44px] font-bold leading-none"
          style={{ background: `${GRADE_COLOR[s.grade]}1f`, color: GRADE_COLOR[s.grade], boxShadow: `inset 0 0 0 1px ${GRADE_COLOR[s.grade]}55` }}>{s.grade}</div>
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-[.16em] text-muted">EcoWard scorecard</div>
          <div className="truncate font-display text-xl font-semibold">{r.name}</div>
          <div className="text-[12px] text-muted">{r.country} · {r.income}</div>
          <span className="mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold" style={{ background: `${q.color}22`, color: q.color }}>{q.label}</span>
        </div>
      </div>
      <p className="mt-3 rounded-xl bg-white/[.03] p-3 text-[12.5px] leading-relaxed text-muted"><b className="text-ink">What to do: </b>{q.action}</p>
      <div className="mt-2">
        <Row icon={Trash2} label="Bed-day efficiency (sets the grade)" tag="obs" tone="text-mint"
          value={<>{r.los.toFixed(1)} d stay vs {r.peer_los.toFixed(1)} d peers</>}
          sub={<>{s.kgPerPatient.toFixed(1)} kg waste per patient vs {s.kgPerPatientPeer.toFixed(1)} kg for peers{s.wasteAtStakeT > 0 ? <> · <b className="text-ink">{fmt(s.wasteAtStakeT, 0)} t a quarter</b> at stake</> : ""}</>} />
        <Row icon={s.bounce ? ShieldAlert : ShieldCheck} label="Safety guardrail: 30-day readmissions" tag="obs" tone={s.bounce ? "text-coral" : "text-mint"}
          value={<>{r.readmit.toFixed(1)}% vs {s.readmitPeer.toFixed(1)}% peers</>}
          sub={s.bounce ? "More than 2 pts above peers: grade lowered one step. Check discharges aren't too early." : "Within 2 pts of peers: shorter stays aren't sending patients back."} />
        <Row icon={Activity} label="Care pressure" tag="ai" tone="text-coral" value={<>{r.pressure} / 100</>} sub={`Wait forecast ${r.fc_wait.toFixed(1)} wks · ICU ${r.fc_icu.toFixed(1)}% next quarter`} />
        <Row icon={TrendingUp} label="2030 growth exposure (World Bank)" tag="ass" tone="text-sky"
          value={<>{s.growthPct >= 0 ? "+" : ""}{s.growthPct}% population a year</>}
          sub={s.bedsBau2030 > 0 ? <>Business as usual needs <b className="text-ink">{fmt(s.bedsBau2030)}</b> new beds by 2030; the EcoWard plan needs <b className="text-ink">{fmt(s.bedsEco2030)}</b>.</> : "No new beds needed by 2030 at the current trend."} />
        <Row icon={Recycle} label="Recycling potential" tag="ass" tone="text-mint"
          value={<>{fmt(s.recyclablePotentialT, 0)} t a quarter</>}
          sub="What 50% capture of recyclable general waste would divert. There's no measured recycling rate in the data; a monthly waste-audit feed would turn this into a measured score." />
      </div>
    </div>
  );
}

type SortK = "priority" | "grade" | "pressure" | "stake";

export default function Scorecard({ sel, setSel }: { sel: Region; setSel: (id: number) => void }) {
  const [filter, setFilter] = useState<Quadrant | null>(null);
  const [sort, setSort] = useState<SortK>("priority");
  const rows = useMemo(() => {
    const order = { act: 0, quick: 1, capacity: 2, monitor: 3 };
    const rs = regions.filter((r) => !filter || scores[r.id].quadrant === filter);
    const by: Record<SortK, (a: Region, b: Region) => number> = {
      priority: (a, b) => order[scores[a.id].quadrant] - order[scores[b.id].quadrant] || scores[b.id].wasteAtStakeT - scores[a.id].wasteAtStakeT || b.pressure - a.pressure,
      grade: (a, b) => scores[b.id].grade.localeCompare(scores[a.id].grade) || scores[b.id].ratio - scores[a.id].ratio,
      pressure: (a, b) => b.pressure - a.pressure,
      stake: (a, b) => scores[b.id].wasteAtStakeT - scores[a.id].wasteAtStakeT,
    };
    return [...rs].sort(by[sort]);
  }, [filter, sort]);
  const grades = Object.values(scores).reduce((o, s) => ({ ...o, [s.grade]: (o[s.grade] ?? 0) + 1 }), {} as Record<string, number>);
  const H = ({ k, children }: { k: SortK; children: React.ReactNode }) => (
    <th className="pr-3 font-medium"><button onClick={() => setSort(k)} className={`inline-flex items-center gap-1 ${sort === k ? "text-mint" : "hover:text-ink"}`}>{children}<ArrowUpDown size={11} /></button></th>
  );

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl font-semibold tracking-tight">Scorecards: care pressure × waste</h2>
        <p className="text-sm text-muted">Every region gets a grade for how efficiently it turns bed-days into care, and lands in one of four boxes that say what to do first. Click a box to filter.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {QK.map((k) => (
          <button key={k} onClick={() => setFilter(filter === k ? null : k)}
            className={`card p-4 text-left transition ${filter === k ? "ring-2" : "hover:bg-white/[.03]"}`} style={filter === k ? { ["--tw-ring-color" as string]: QUADRANTS[k].color } : undefined}>
            <div className="flex items-center gap-2 text-[12px] text-muted"><span className="h-2.5 w-2.5 rounded-full" style={{ background: QUADRANTS[k].color }} />{QUADRANTS[k].label}</div>
            <div className="mt-1 font-display text-[26px] font-semibold">{quadrantCounts[k]} <span className="text-sm font-normal text-muted">regions</span></div>
            <div className="text-[12px] text-muted">{QUADRANTS[k].short}</div>
          </button>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.45fr_1fr]">
        <div className="card p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><h3 className="font-display text-lg font-semibold">Where pressure meets waste</h3>
              <p className="text-xs text-muted">Each dot is a region. Right of the line: more waste per patient than peers (longer stays). Above: high forecast pressure.</p></div>
            <div className="flex gap-1.5"><Tag kind="obs" /><Tag kind="ai" /></div>
          </div>
          <QuadrantChart sel={sel} setSel={setSel} filter={filter} height={470} />
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
            <span>Grades across 212 regions:</span>
            {["A", "B", "C", "D", "E", "F"].map((g) => <span key={g}><b style={{ color: GRADE_COLOR[g] }}>{g}</b> {grades[g] ?? 0}</span>)}
          </div>
        </div>
        <ScoreCard r={sel} />
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-5">
          <div className="flex items-center gap-2"><ClipboardList size={17} className="text-mint" /><h3 className="font-display text-lg font-semibold">League table</h3>
            <span className="text-[12px] text-muted">{rows.length} regions{filter ? ` · ${QUADRANTS[filter].label}` : ""}</span></div>
          {filter && <button onClick={() => setFilter(null)} className="text-[12px] text-mint">Show all</button>}
        </div>
        <div className="max-h-[460px] overflow-auto">
          <table className="w-full min-w-[820px] text-left text-[12.5px]">
            <thead className="sticky top-0 bg-surface text-muted"><tr>
              <th className="py-2.5 pl-5 pr-3 font-medium">Region</th>
              <H k="priority">Box</H><H k="grade">Grade</H>
              <th className="pr-3 font-medium">Stay vs peers</th><th className="pr-3 font-medium">Readmissions</th>
              <H k="pressure">Pressure</H><H k="stake">Waste at stake / qtr</H>
              <th className="pr-5 font-medium">Recycling potential / qtr</th>
            </tr></thead>
            <tbody>{rows.map((r) => {
              const s = scores[r.id];
              return (
                <tr key={r.id} onClick={() => setSel(r.id)} className={`cursor-pointer border-t border-line ${r.id === sel.id ? "bg-mint/10" : "hover:bg-white/[.03]"}`}>
                  <td className="py-2 pl-5 pr-3"><div className="font-medium text-ink">{r.name}</div><div className="text-[11px] text-faint">{r.income}</div></td>
                  <td className="pr-3"><span className="whitespace-nowrap text-[11.5px] font-medium" style={{ color: QUADRANTS[s.quadrant].color }}>{QUADRANTS[s.quadrant].label}</span></td>
                  <td className="pr-3 font-display text-base font-bold" style={{ color: GRADE_COLOR[s.grade] }}>{s.grade}</td>
                  <td className="whitespace-nowrap pr-3">{r.los.toFixed(1)} <span className="text-faint">/ {r.peer_los.toFixed(1)} d</span></td>
                  <td className={`whitespace-nowrap pr-3 ${s.bounce ? "text-coral" : ""}`}>{r.readmit.toFixed(1)}%{s.bounce ? " ⚠" : ""}</td>
                  <td className="pr-3">{r.pressure}</td>
                  <td className="whitespace-nowrap pr-3">{s.wasteAtStakeT > 0 ? `${fmt(s.wasteAtStakeT, 0)} t` : <span className="text-faint">—</span>}</td>
                  <td className="whitespace-nowrap pr-5 text-muted">{fmt(s.recyclablePotentialT, 0)} t</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      </div>
      <Footnote extra="Grade = average stay ÷ income-group median (A ≤ 0.85, B ≤ 0.95, C ≤ 1.05, D ≤ 1.2, E ≤ 1.4, F above), one step lower if 30-day readmissions are over 2 pts above peers. Waste per patient = stay × WHO hazardous kg per bed-day ÷ 15%. Waste at stake = closing the full gap to the peer median. Recycling potential is assumed (50% capture of the recyclable 25%); the dataset has no measured recycling." />
    </div>
  );
}

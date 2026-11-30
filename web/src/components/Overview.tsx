"use client";
import { AlertTriangle } from "lucide-react";
import WorldMap from "./WorldMap";
import { QuadrantChart } from "./Scorecard";
import { QUADRANTS } from "@/lib/score";
import { Footnote, Kpi, Tag } from "./ui";
import { regions, topPriority, fmt, signed, type Region } from "@/lib/data";

const avg = (k: keyof Region) => regions.reduce((s, r) => s + (r[k] as number), 0) / regions.length;

export default function Overview({ sel, setSel, country, setCountry }:
  { sel: Region; setSel: (id: number) => void; country: string; setCountry: (iso: string) => void }) {
  const list = topPriority.slice(0, 8);
  const pts = regions.map((r) => ({ ...r, act: r.pressure >= 60 && r.los_gap > 0 }));
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Elective wait · 2025 Q1" tag="ai" value={`${fmt(avg("fc_wait"), 1)} wks`} sub={`${signed(avg("fc_wait") - avg("wait"), 2)} vs 2024 Q4 (avg region)`} />
        <Kpi label="ICU occupancy · 2025 Q1" tag="ai" value={`${fmt(avg("fc_icu"), 1)}%`} sub={`${signed(avg("fc_icu") - avg("icu"))} pts vs 2024 Q4`} />
        <Kpi label="Regions staying longer than peers" tag="obs" value={regions.filter((r) => r.los_gap > 0).length} sub="avoidable bed-days to investigate" tone="amber" />
        <Kpi label="Act-now regions" tag="ai" value={pts.filter((p) => p.act).length} sub="high pressure + longer stays" tone="coral" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <div><h3 className="font-display text-lg font-semibold">Pressure map</h3>
              <p className="text-xs text-muted">Average EcoWard pressure score of each country's regions. Click a country.</p></div>
            <Tag kind="ai" />
          </div>
          <WorldMap selected={country} onSelect={setCountry} />
        </div>
        <div className="card p-5">
          <div className="flex items-center gap-2"><AlertTriangle size={16} className="text-coral" /><h3 className="font-display text-lg font-semibold">Priority regions</h3></div>
          <p className="mb-3 text-xs text-muted">Highest pressure among regions with stays above their peer median.</p>
          <div className="space-y-1.5">
            {list.map((r, i) => (
              <button key={r.id} onClick={() => setSel(r.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition ${r.id === sel.id ? "bg-mint/12 ring-1 ring-mint/40" : "hover:bg-white/5"}`}>
                <span className="w-4 text-xs text-faint">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{r.name}</span>
                  <span className="block text-[11px] text-muted">wait → {r.fc_wait.toFixed(1)} wks · LOS +{r.los_gap.toFixed(1)} d vs peers</span>
                </span>
                <span className="font-display text-lg font-semibold text-coral">{r.pressure}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div><h3 className="font-display text-lg font-semibold">Where pressure meets waste</h3>
            <p className="text-xs text-muted">Each dot is a region. Top-right: high forecast pressure <i>and</i> more waste per patient than peers — the best targets for prevention. Full scorecards in the Scorecards tab.</p></div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted">
            {Object.values(QUADRANTS).map((q) => <span key={q.label} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: q.color }} />{q.label}</span>)}
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full border-2 border-ink" />Selected</span>
          </div>
        </div>
        <QuadrantChart sel={sel} setSel={setSel} height={360} />
        <Footnote extra="Pressure = percentile ranks: wait forecast 35%, ICU forecast 25%, ED 4-hr 20%, staff burnout 20%. LOS peers = income-group median." />
      </div>
    </div>
  );
}

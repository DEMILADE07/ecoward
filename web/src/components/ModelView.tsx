"use client";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList } from "recharts";
import { ShieldCheck } from "lucide-react";
import { ChartTip, Footnote, Tag } from "./ui";
import { model, series, type Region } from "@/lib/data";

const NAMES: Record<string, string> = { persistence: "Next = this quarter", rolling_4q_mean: "4-quarter average", lightgbm: "EcoWard AI" };

export default function ModelView({ r }: { r: Region }) {
  const T = model.eval.targets;
  const bt = (model.backtest[r.id] as [number, number, number][]).map(([q, a, f]) => ({ q: series.quarters[q - 1], actual: a, forecast: f }));
  const block = (key: string, title: string, unit: string) => {
    const d = Object.entries(T[key].mae as Record<string, number>).map(([k, v]) => ({ name: NAMES[k], v, ai: k === "lightgbm" }));
    return (
      <div className="card p-5">
        <div className="flex items-center justify-between"><h3 className="font-display text-lg font-semibold">{title}</h3>
          <span className={`pill ${T[key].lightgbm_vs_best_baseline_pct > 3 ? "tag-obs" : "tag-ass"}`}>{T[key].lightgbm_vs_best_baseline_pct}% better than best rule</span></div>
        <p className="text-xs text-muted">Mean absolute error, {unit}, on 1,696 unseen region-quarters (lower is better)</p>
        <div className="h-[170px]">
          <ResponsiveContainer>
            <BarChart data={d} layout="vertical" margin={{ left: 10, right: 50, top: 10 }} barSize={18}>
              <XAxis type="number" hide domain={[0, "dataMax"]} />
              <YAxis type="category" dataKey="name" width={130} tickLine={false} axisLine={false} />
              <Bar isAnimationActive={false} dataKey="v" radius={[0, 4, 4, 0]}>
                {d.map((x) => <Cell key={x.name} fill={x.ai ? "#34d399" : "#1f3d42"} />)}
                <LabelList dataKey="v" position="right" formatter={(v: any) => Number(v).toFixed(2)} fill="#eaf6f2" fontSize={12} /> {/* eslint-disable-line @typescript-eslint/no-explicit-any */}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  };
  return (
    <div className="space-y-5">
      <div><h2 className="font-display text-2xl font-semibold tracking-tight">Does the AI beat simple rules?</h2>
        <p className="text-sm text-muted">Trained on 2018–2022, tested on 2023 Q1 – 2024 Q4 — quarters the model never saw.</p></div>
      <div className="grid gap-5 lg:grid-cols-2">
        {block("elective_wait_weeks", "Elective wait forecast", "weeks")}
        {block("icu_occupancy_pct", "ICU occupancy forecast", "percentage points")}
      </div>
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="card p-5">
          <div className="flex items-center justify-between"><h3 className="font-display text-lg font-semibold">Back-test: {r.name}</h3><Tag kind="ai" /></div>
          <p className="text-xs text-muted">One-quarter-ahead elective-wait forecasts vs what actually happened.</p>
          <div className="mt-2 h-[240px]">
            <ResponsiveContainer>
              <LineChart data={bt} margin={{ top: 10, right: 12, left: 0 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="q" stroke="#2b4a4f" tickLine={false} />
                <YAxis stroke="#2b4a4f" tickLine={false} width={36} domain={["auto", "auto"]} />
                <Tooltip content={<ChartTip unit=" wks" />} />
                <Line isAnimationActive={false} dataKey="actual" name="Actual" stroke="#eaf6f2" strokeWidth={2} dot={{ r: 3 }} />
                <Line isAnimationActive={false} dataKey="forecast" name="AI forecast" stroke="#34d399" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <Footnote />
        </div>
        <div className="card p-5 text-sm">
          <div className="flex items-center gap-2 text-mint"><ShieldCheck size={18} /><span className="font-semibold">How we kept it honest</span></div>
          <ul className="mt-4 space-y-3 text-[13px] leading-relaxed text-muted">
            <li><b className="text-ink">No look-ahead.</b> Features use only what was known at forecast time; staff-survey results enter the quarter after Q4 fieldwork.</li>
            <li><b className="text-ink">No pandemic labels.</b> The model never sees phase names — it wouldn't know them in advance.</li>
            <li><b className="text-ink">Beat the baseline or don't ship.</b> Each target ships the best of three methods on unseen data.</li>
            <li><b className="text-ink">ICU is noisy.</b> Quarter-to-quarter ICU swings ≈ ±3 pts in this data, so gains are small — and we say so.</li>
            <li><b className="text-ink">Key signal:</b> staff burnout is the #2 driver of wait forecasts, linking workforce strain to the backlog.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

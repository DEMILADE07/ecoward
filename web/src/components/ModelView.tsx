"use client";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList } from "recharts";
import { ShieldCheck } from "lucide-react";
import { ChartTip, Footnote, Tag } from "./ui";
import { model, series, drivers, type Region } from "@/lib/data";

const nice = (n: string) => n.replace(/^elective wait weeks/, "Elective wait").replace(/^burnout index \(latest staff survey\)/, "Staff burnout (survey)").replace(/^icu occupancy pct/, "ICU occupancy")
  .replace(/^ed 4hr pct/, "ED 4-hour %").replace(/^excess mortality per 100k/, "Excess mortality").replace(/^respiratory illness pct/, "Respiratory illness").replace(/^avg length of stay days/, "Length of stay")
  .replace(/^readmission 30d pct/, "Readmissions").replace(/^vacancy rate pct \(latest staff survey\)/, "Vacancies (survey)");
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
                {d.map((x) => <Cell key={x.name} fill={x.ai ? "#3ddc97" : "#3a4d44"} />)}
                <LabelList dataKey="v" position="right" formatter={(v: any) => Number(v).toFixed(2)} fill="#e9f3ee" fontSize={12} /> {/* eslint-disable-line @typescript-eslint/no-explicit-any */}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  };
  const W = T.elective_wait_weeks;
  const imp = Object.entries(W.top_features as Record<string, number>).slice(0, 6);
  const why = drivers[r.id].wait.slice(0, 4);
  return (
    <div className="space-y-5">
      {/* HOW IT WORKS */}
      <div>
        <div className="font-mono text-[12px] uppercase tracking-[.18em] text-mint">The forecasting model</div>
        <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight sm:text-3xl">How EcoWard predicts next quarter, in plain words</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
          For every region, EcoWard forecasts two things one quarter ahead: <b className="text-ink">how long people wait for planned surgery</b> and <b className="text-ink">how full the ICU will be</b>.
          It learns from six years of history across 212 regions, then shows its working: a forecast, an honest range, and the reasons behind it. <a href="/forecast" className="font-semibold text-mint hover:underline">Try it on your own data →</a>
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[
          { n: "01 · Learn", t: "From history", d: `${W.n_train.toLocaleString("en-GB")} examples from 2018–2022. Each one pairs what a region looked like in a quarter with what happened the next quarter.` },
          { n: "02 · Read", t: `${model.eval.features} signals per region`, d: "8 hospital measures (waits, ICU, emergency 4-hour %, excess deaths, respiratory illness, stay length, readmissions, beds), each as today's level, last quarter's change, the change before that and a 4-quarter average, plus the latest staff survey (burnout, vacancies, doctors, nurses)." },
          { n: "03 · Model", t: "Gradient-boosted trees", d: `LightGBM builds a chain of small decision trees; each new tree fixes the mistakes of the ones before. It predicts how much the wait will move from today, not the level from scratch, which keeps it grounded.` },
          { n: "04 · Test", t: "On quarters it never saw", d: `Scored on ${W.n_test.toLocaleString("en-GB")} region-quarters from 2023–24, against two simple rules ("same as now" and "4-quarter average"). The winner ships. The 80% range comes from its real errors.` },
        ].map((s) => (
          <div key={s.n} className="card p-5">
            <div className="font-mono text-[11px] uppercase tracking-[.14em] text-mint">{s.n}</div>
            <div className="mt-1 font-display text-lg font-semibold">{s.t}</div>
            <p className="mt-2 text-[13px] leading-relaxed text-muted">{s.d}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 text-[11px] text-muted">
        {["LightGBM · L1 (median) loss, robust to outliers", "learning rate 0.03 · 15 leaves · ≥40 regions per leaf", `${W.rounds} trees for waits · ${T.icu_occupancy_pct.rounds} for ICU (early stopping on 2022)`, "no pandemic labels, no future data"].map((x) => (
          <span key={x} className="rounded-md border border-line bg-white/[.03] px-2 py-1 font-mono">{x}</span>
        ))}
      </div>

      {/* EXPLAINABILITY */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <div className="flex items-center justify-between"><h3 className="font-display text-lg font-semibold">Explainability: how to read the &quot;why&quot;</h3><span className="pill tag-ai">SHAP</span></div>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            A forecast nobody can question is a forecast nobody should act on. So every forecast comes with its reasons, using <b className="text-ink">SHAP</b> (TreeSHAP), a standard method from game theory.
            Think of each signal as a player in a team: SHAP fairly splits the forecast&apos;s &quot;score&quot; between them. Start from a typical quarter&apos;s change; each signal then <span className="text-coral">adds</span> or <span className="text-mint">takes away</span> weeks, and together they add up to the prediction.
          </p>
          <div className="mt-4 rounded-xl bg-white/[.03] p-4">
            <div className="text-[11px] font-semibold uppercase tracking-[.14em] text-muted">{r.name} · biggest reasons for the wait forecast</div>
            <div className="mt-2 space-y-1.5 text-[13px]">
              {why.map(([n, v]) => (
                <div key={n} className="flex justify-between gap-3"><span className="text-ink/85">{nice(n)}</span><span className={v > 0 ? "text-coral" : "text-mint"}>{v > 0 ? "+" : "−"}{Math.abs(v).toFixed(2)} wks</span></div>
              ))}
            </div>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-faint">These show what the model relied on, not proven causes. They point a manager to where to look; local teams confirm before acting. The full chart is on the Region deep-dive tab.</p>
        </div>
        <div className="card p-5">
          <h3 className="font-display text-lg font-semibold">What the model learned matters most</h3>
          <p className="text-xs text-muted">Share of the wait model&apos;s total importance (gain), across all regions</p>
          <div className="mt-4 space-y-3">
            {imp.map(([n, v]) => (
              <div key={n} className="text-[12.5px]">
                <div className="flex justify-between"><span className="text-ink/85">{nice(n)}</span><span className="text-muted">{Math.round(v * 100)}%</span></div>
                <div className="mt-1 h-2 rounded-full bg-white/5"><div className="h-full rounded-full" style={{ width: `${(v / imp[0][1]) * 100}%`, background: n.startsWith("burnout") ? "#f2b33d" : "#3ddc97" }} /></div>
              </div>
            ))}
          </div>
          <p className="mt-4 rounded-xl bg-amber/10 p-3 text-[12.5px] leading-relaxed text-ink/85"><b className="text-amber">Finding:</b> staff burnout is the #2 signal. Tired, short-staffed teams come before longer queues, so workforce data belongs in capacity planning.</p>
        </div>
      </div>

      <div className="pt-2"><h2 className="font-display text-2xl font-semibold tracking-tight">Does the AI beat simple rules?</h2>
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
                <XAxis dataKey="q" stroke="#33443c" tickLine={false} />
                <YAxis stroke="#33443c" tickLine={false} width={36} domain={["auto", "auto"]} />
                <Tooltip content={<ChartTip unit=" wks" />} />
                <Line isAnimationActive={false} dataKey="actual" name="Actual" stroke="#e9f3ee" strokeWidth={2} dot={{ r: 3 }} />
                <Line isAnimationActive={false} dataKey="forecast" name="AI forecast" stroke="#3ddc97" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3 }} />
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

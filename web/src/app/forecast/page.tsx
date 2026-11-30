"use client";
import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Upload, Download, Sparkles, RotateCcw, Table2, ArrowRight } from "lucide-react";
import { ChartTip, Footnote } from "@/components/ui";
import { OPS, SURVEY, COL_LABEL, forecast, type TargetKey } from "@/lib/forecastEngine";
import sample from "@/data/sample_sheet.json";

type Row = Record<string, string>;
const COLS = ["quarter", ...OPS];
const toRows = (): Row[] => sample.rows.map((r) => ({ quarter: r.year_quarter, ...Object.fromEntries(OPS.map((c) => [c, String((r as Record<string, number | string>)[c])])) }));
const toSurvey = (): Row => Object.fromEntries(SURVEY.map((c) => [c, String((sample.survey as Record<string, number>)[c])]));
const blankRows = (): Row[] => ["Q1", "Q2", "Q3", "Q4"].map((q) => ({ quarter: `2025 ${q}`, ...Object.fromEntries(OPS.map((c) => [c, ""])) }));
const num = (s: string | undefined) => (s === undefined || s.trim() === "" ? NaN : Number(s.replace(/,/g, "")));

function parseCsv(text: string): { rows: Row[]; survey: Row } {
  const lines = text.trim().split(/\r?\n/).map((l) => l.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, "")));
  const head = lines[0].map((h) => h.toLowerCase());
  const idx = (c: string) => head.indexOf(c);
  const rows = lines.slice(1).filter((l) => l.some((c) => c)).map((l) => ({
    quarter: l[idx("quarter")] ?? l[idx("year_quarter")] ?? "", ...Object.fromEntries(OPS.map((c) => [c, idx(c) >= 0 ? l[idx(c)] ?? "" : ""])),
  }));
  const survey: Row = {};
  for (const c of SURVEY) {
    const vals = lines.slice(1).map((l) => (idx(c) >= 0 ? l[idx(c)] : "")).filter((v) => v);
    survey[c] = vals.length ? vals[vals.length - 1] : "";
  }
  return { rows, survey };
}

export default function ForecastPage() {
  const [rows, setRows] = useState<Row[]>(toRows);
  const [survey, setSurvey] = useState<Row>(toSurvey);
  const [isSample, setIsSample] = useState(true);
  const [msg, setMsg] = useState("");
  const file = useRef<HTMLInputElement>(null);

  const ready = rows.length >= 3 && rows.slice(-3).every((r) => Number.isFinite(num(r.elective_wait_weeks)) && Number.isFinite(num(r.icu_occupancy_pct)));
  const res = useMemo(() => {
    if (!ready) return null;
    const R = rows.map((r) => Object.fromEntries(OPS.map((c) => [c, num(r[c])])));
    const S = Object.fromEntries(SURVEY.map((c) => [c, num(survey[c])]));
    return { wait: forecast(R, S, "elective_wait_weeks"), icu: forecast(R, S, "icu_occupancy_pct") };
  }, [rows, survey, ready]);

  const edit = (i: number, c: string, v: string) => { setIsSample(false); setRows((rs) => rs.map((r, k) => (k === i ? { ...r, [c]: v } : r))); };
  const onFile = async (f?: File) => {
    if (!f) return;
    try {
      const p = parseCsv(await f.text());
      if (p.rows.length < 3) throw new Error("need at least 3 quarters");
      setRows(p.rows.slice(-8)); setSurvey(p.survey); setIsSample(false); setMsg(`Loaded ${p.rows.length} quarters from ${f.name}.`);
    } catch (e) { setMsg(`Couldn't read that file (${(e as Error).message}). Use the template's column names.`); }
  };
  const template = () => {
    const head = [...COLS, ...SURVEY].join(",");
    const body = toRows().map((r, i, a) => [...COLS.map((c) => r[c]), ...SURVEY.map((c) => (i === a.length - 1 ? toSurvey()[c] : ""))].join(","));
    const url = URL.createObjectURL(new Blob([[head, ...body].join("\n")], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = "ecoward_forecast_template.csv"; a.click(); URL.revokeObjectURL(url);
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="font-mono text-[12px] uppercase tracking-[.18em] text-mint">Try the AI</div>
      <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Forecast your own region. <span className="text-gradient">Right here, live.</span></h1>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted">
        Fill in the sheet with your region&apos;s last few quarters (or upload a CSV). EcoWard&apos;s trained forecasting model runs in your browser and predicts next quarter&apos;s
        <b className="text-ink"> elective wait</b> and <b className="text-ink">ICU occupancy</b>, with an 80% range and the reasons behind it. Nothing is uploaded anywhere.
      </p>

      {/* SHEET */}
      <div className="card mt-6 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-display text-lg font-semibold"><Table2 size={18} className="text-mint" />1 · Your data: last 3–4 quarters, oldest first</div>
          <div className="flex flex-wrap gap-2 text-[13px]">
            <button onClick={() => { setRows(toRows()); setSurvey(toSurvey()); setIsSample(true); setMsg(""); }} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 hover:bg-white/5"><RotateCcw size={14} />Example: {sample.region}</button>
            <button onClick={() => { setRows(blankRows()); setSurvey(Object.fromEntries(SURVEY.map((c) => [c, ""]))); setIsSample(false); setMsg(""); }} className="rounded-lg border border-line px-3 py-1.5 hover:bg-white/5">Clear sheet</button>
            <button onClick={template} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 hover:bg-white/5"><Download size={14} />CSV template</button>
            <button onClick={() => file.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg bg-mint px-3 py-1.5 font-semibold text-bg"><Upload size={14} />Upload CSV</button>
            <input ref={file} type="file" accept=".csv,text/csv,.txt" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
        </div>
        {msg && <p className="mt-2 text-xs text-amber">{msg}</p>}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-[13px]">
            <thead><tr>{COLS.map((c) => <th key={c} className="border-b border-line px-1.5 pb-2 text-left text-[11px] font-semibold uppercase tracking-wide text-muted">{c === "quarter" ? "Quarter" : COL_LABEL[c]}</th>)}</tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  {COLS.map((c) => {
                    const bad = c !== "quarter" && r[c].trim() !== "" && !Number.isFinite(num(r[c]));
                    const key = (c === "elective_wait_weeks" || c === "icu_occupancy_pct");
                    return (
                      <td key={c} className="px-1 py-1">
                        <input value={r[c]} onChange={(e) => edit(i, c, e.target.value)} inputMode={c === "quarter" ? "text" : "decimal"}
                          className={`w-full rounded-md border bg-white/[.03] px-2 py-1.5 font-mono text-[12.5px] outline-none focus:border-mint ${bad ? "border-coral" : key ? "border-mint/30" : "border-line"}`} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[13px]">
          <button onClick={() => setRows((rs) => [...rs, { quarter: "", ...Object.fromEntries(OPS.map((c) => [c, ""])) }].slice(-8))} className="rounded-lg border border-line px-3 py-1.5 hover:bg-white/5">+ Add quarter</button>
          {rows.length > 3 && <button onClick={() => setRows((rs) => rs.slice(1))} className="rounded-lg border border-line px-3 py-1.5 hover:bg-white/5">Remove oldest</button>}
        </div>
        <div className="mt-5 border-t border-line pt-4">
          <div className="text-[12px] font-semibold uppercase tracking-wide text-muted">Latest staff survey</div>
          <div className="mt-2 grid gap-3 sm:grid-cols-4">
            {SURVEY.map((c) => (
              <label key={c} className="text-[12px] text-muted">{COL_LABEL[c]}
                <input value={survey[c] ?? ""} onChange={(e) => { setIsSample(false); setSurvey((s) => ({ ...s, [c]: e.target.value })); }} inputMode="decimal"
                  className="mt-1 w-full rounded-md border border-line bg-white/[.03] px-2 py-1.5 font-mono text-[12.5px] text-ink outline-none focus:border-mint" />
              </label>
            ))}
          </div>
        </div>
        <p className="mt-3 text-[11px] text-faint">Waits and ICU (green-edged) are required for the last 3 quarters. Other blanks are allowed: the model handles missing values the way it learned to.</p>
      </div>

      {/* RESULTS */}
      <div className="mt-6 flex items-center gap-2 font-display text-lg font-semibold"><Sparkles size={18} className="text-mint" />2 · The AI&apos;s forecast for next quarter</div>
      {!res ? (
        <div className="card mt-3 p-6 text-sm text-muted">Add elective wait and ICU occupancy for at least the last 3 quarters to see the forecast.</div>
      ) : (
        <div className="mt-3 grid gap-5 lg:grid-cols-2">
          {([["wait", "Elective wait", " wks", 1], ["icu", "ICU occupancy", "%", 1]] as const).map(([k, title, u, d]) => {
            const f = res[k];
            const drv = f.reasons.slice().reverse().map((x) => ({ name: x.name, v: +x.v.toFixed(3) }));
            const up = f.change > 0;
            return (
              <div key={k} className="card p-5">
                <div className="flex items-center justify-between"><h3 className="font-display text-lg font-semibold">{title}</h3><span className="pill tag-ai">AI forecast</span></div>
                <div className="mt-3 flex flex-wrap items-end gap-6">
                  <div><div className="text-[11px] uppercase tracking-wide text-muted">Last quarter</div><div className="font-display text-3xl font-semibold text-ink/70">{f.current.toFixed(d)}{u}</div></div>
                  <ArrowRight className="mb-2 text-muted" />
                  <div><div className="text-[11px] uppercase tracking-wide text-muted">Next quarter</div><div className={`font-display text-5xl font-semibold ${up ? "text-coral" : "text-mint"}`}>{f.value.toFixed(d)}{u}</div></div>
                  <div className="mb-1 text-[13px] text-muted">80% range<br /><b className="text-ink">{f.lo.toFixed(d)} – {f.hi.toFixed(d)}{u}</b></div>
                </div>
                {isSample && Math.abs(f.value - (k === "wait" ? sample.expected.elective_wait_weeks : sample.expected.icu_occupancy_pct)) < 0.01 && <p className="mt-2 text-[12px] text-mint">✓ Matches EcoWard&apos;s published forecast for {sample.region} ({(k === "wait" ? sample.expected.elective_wait_weeks : sample.expected.icu_occupancy_pct).toFixed(2)}).</p>}
                <div className="mt-4 text-[12px] text-muted">Why: each bar is how much a signal pushed the forecast <span className="text-coral">up</span> or <span className="text-mint">down</span> ({f.unit})</div>
                <div className="h-[220px]">
                  <ResponsiveContainer>
                    <BarChart data={drv} layout="vertical" margin={{ left: 8, right: 16 }}>
                      <XAxis type="number" stroke="#33443c" tickLine={false} />
                      <YAxis type="category" dataKey="name" width={200} tick={{ fontSize: 11, fill: "#93a89d" }} tickLine={false} axisLine={false} />
                      <Tooltip cursor={{ fill: "rgb(255 255 255 / .04)" }} content={<ChartTip />} />
                      <Bar isAnimationActive={false} dataKey="v" name="Push" radius={4} barSize={14}>
                        {drv.map((x) => <Cell key={x.name} fill={x.v > 0 ? "#f26b5b" : "#3ddc97"} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-[11px] leading-relaxed text-faint">{f.trees} trees · typical error ±{f.mae.toFixed(2)} on unseen quarters · reasons use path attribution, a fast relative of SHAP · what the model relied on, not proven causes.</p>
              </div>
            );
          })}
        </div>
      )}

      <div className="card mt-6 grid gap-4 p-5 text-[13px] leading-relaxed text-muted md:grid-cols-3">
        <div><b className="text-ink">Same model, not a demo copy.</b> These are the exact LightGBM trees behind the dashboard, exported from our Python pipeline; the example reproduces the published forecast to the decimal.</div>
        <div><b className="text-ink">How it reads your sheet.</b> For each measure: the latest value, the last two changes and the 4-quarter average (36 signals), plus the latest staff survey. Then it predicts the change from last quarter.</div>
        <div><b className="text-ink">Use with care.</b> Trained on the organisers&apos; synthetic 32-country scenario. Real data should be validated locally before decisions. <Link href="/dashboard?tab=model" className="text-mint hover:underline">How the AI works →</Link></div>
      </div>
      <Footnote />
    </main>
  );
}

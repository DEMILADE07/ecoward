"use client";
import { animate, useInView } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { FOOTER } from "@/lib/data";

export function Counter({ to, decimals = 0, prefix = "", suffix = "", duration = 1.6 }:
  { to: number; decimals?: number; prefix?: string; suffix?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const c = animate(0, to, { duration, ease: [0.16, 1, 0.3, 1], onUpdate: setV });
    return () => c.stop();
  }, [inView, to, duration]);
  return <span ref={ref}>{prefix}{v.toLocaleString("en-GB", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}{suffix}</span>;
}

export function Reveal({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"" | "armed" | "in">("");
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (el.getBoundingClientRect().top < window.innerHeight) { setState("in"); return; }
    setState("armed");
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setState("in"); io.disconnect(); } }, { rootMargin: "0px 0px -40px 0px" });
    io.observe(el);
    const t = setTimeout(() => setState("in"), 4000); // never leave content hidden
    return () => { io.disconnect(); clearTimeout(t); };
  }, []);
  return <div ref={ref} className={`reveal ${state} ${className}`} style={{ animationDelay: `${delay}s` }}>{children}</div>;
}

export function Tag({ kind }: { kind: "obs" | "ai" | "ass" }) {
  const label = { obs: "Observed", ai: "AI forecast", ass: "Assumed" }[kind];
  return <span className={`pill tag-${kind}`}>{label}</span>;
}

export function Footnote({ extra }: { extra?: string }) {
  return <p className="mt-3 text-[11px] text-faint">{FOOTER}{extra ? ` ${extra}` : ""}</p>;
}

export function Kpi({ label, value, sub, tone = "ink", tag }:
  { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: "ink" | "mint" | "coral" | "amber" | "sky"; tag?: "obs" | "ai" | "ass" }) {
  const color = { ink: "text-ink", mint: "text-mint", coral: "text-coral", amber: "text-amber", sky: "text-sky" }[tone];
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between gap-2 text-[12px] text-muted">{label}{tag && <Tag kind={tag} />}</div>
      <div className={`mt-1.5 font-display text-[26px] font-semibold tracking-tight ${color}`}>{value}</div>
      {sub && <div className="mt-0.5 text-[12px] text-muted">{sub}</div>}
    </div>
  );
}

export function ChartTip({ active, payload, label, unit = "", labelFmt }:
  { active?: boolean; payload?: any[]; label?: any; unit?: string; labelFmt?: (l: any) => string }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-surface-2/95 px-3 py-2 text-xs shadow-2xl backdrop-blur">
      <div className="mb-1 font-medium text-ink">{labelFmt ? labelFmt(label) : label}</div>
      {payload.filter((p) => p.value != null && !String(p.dataKey).startsWith("_")).map((p) => (
        <div key={p.dataKey} className="flex items-center gap-2 text-muted">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.stroke || p.fill }} />
          {p.name}: <span className="font-medium text-ink">{typeof p.value === "number" ? p.value.toLocaleString("en-GB", { maximumFractionDigits: 1 }) : p.value}{unit}</span>
        </div>
      ))}
    </div>
  );
}

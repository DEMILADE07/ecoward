"use client";
import { useMemo, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import { countries, ISO_NUM, type Country } from "@/lib/data";

// Sequential single-hue ramp (coral), low -> high pressure, stepped for a dark surface.
const RAMP = ["#3a2a28", "#5c3530", "#82413a", "#a94c42", "#d0574b", "#f26b5b", "#ff9a8c"];
const W = 960, H = 470;

export default function WorldMap({ selected, onSelect }: { selected?: string; onSelect: (iso3: string) => void }) {
  const [hover, setHover] = useState<{ c: Country; x: number; y: number } | null>(null);
  const { paths, byNum, scale } = useMemo(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const geo = feature(world as any, (world as any).objects.countries) as any;
    const feats = geo.features.filter((f: any) => f.properties.name !== "Antarctica"); // eslint-disable-line @typescript-eslint/no-explicit-any
    const proj = geoNaturalEarth1().fitSize([W, H], { type: "FeatureCollection", features: feats });
    const path = geoPath(proj);
    const byNum: Record<string, Country> = {};
    countries.forEach((c) => (byNum[ISO_NUM[c.iso3]] = c));
    const ps = countries.map((c) => c.pressure);
    const lo = Math.min(...ps), hi = Math.max(...ps);
    const scale = (v: number) => RAMP[Math.min(RAMP.length - 1, Math.floor(((v - lo) / (hi - lo + 1e-9)) * RAMP.length))];
    return { paths: feats.map((f: any) => ({ id: String(f.id), d: path(f) as string })), byNum, scale }; // eslint-disable-line @typescript-eslint/no-explicit-any
  }, []);

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" onMouseLeave={() => setHover(null)}>
        {paths.map((p: { id: string; d: string }) => {
          const c = byNum[p.id];
          const sel = c && c.iso3 === selected;
          return (
            <path key={p.id} d={p.d}
              fill={c ? scale(c.pressure) : "rgb(255 255 255 / .045)"}
              stroke={sel ? "#3ddc97" : "#06100c"} strokeWidth={sel ? 2 : 0.6}
              className={c ? "cursor-pointer transition-opacity hover:opacity-80" : ""}
              onMouseMove={(e) => {
                if (!c) return setHover(null);
                const r = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                setHover({ c, x: e.clientX - r.left, y: e.clientY - r.top });
              }}
              onClick={() => c && onSelect(c.iso3)} />
          );
        })}
      </svg>
      {hover && (
        <div className="pointer-events-none absolute z-10 w-56 -translate-x-1/2 -translate-y-[110%] rounded-xl border border-line bg-surface-2/95 p-3 text-xs shadow-2xl backdrop-blur"
          style={{ left: hover.x, top: hover.y }}>
          <div className="font-semibold text-ink">{hover.c.country}</div>
          <div className="mt-1 grid grid-cols-2 gap-x-2 gap-y-0.5 text-muted">
            <span>Avg pressure</span><span className="text-right text-ink">{hover.c.pressure}/100</span>
            <span>Wait forecast</span><span className="text-right text-ink">{hover.c.fc_wait} wks</span>
            <span>Wait 2019 → 2024</span><span className="text-right text-ink">{hover.c.wait_2019} → {hover.c.wait_2024}</span>
            <span>Regions</span><span className="text-right text-ink">{hover.c.regions}</span>
          </div>
          <div className="mt-1.5 text-[10px] text-faint">Click to explore its regions</div>
        </div>
      )}
      <div className="mt-2 flex items-center gap-2 text-[11px] text-muted">
        <span>Lower pressure</span>
        <div className="flex">{RAMP.map((c) => <span key={c} className="h-2 w-6 first:rounded-l last:rounded-r" style={{ background: c }} />)}</div>
        <span>Higher pressure</span>
        <span className="ml-3 inline-block h-2 w-4 rounded bg-white/5" /> <span>not in dataset</span>
      </div>
    </div>
  );
}

// 2030 outlook: business as usual vs the EcoWard path, for one region or the whole network.
import { outlook2030, DEFAULTS, HORIZON_YEARS, type Assumptions } from "@/lib/engine";
import { growth, fmt, type Region } from "@/lib/data";

export type OutlookTotals = {
  patientsToday: number; patients2030: number;
  bau: { extraBeds: number; incineratedT: number; recycledT: number; kgPerPatient: number };
  eco: { extraBeds: number; incineratedT: number; recycledT: number; kgPerPatient: number };
  todayIncineratedT: number;
};

export function regionOutlook(r: Region, a: Assumptions = DEFAULTS) {
  return outlook2030(r.beds, r.los, r.income, r.peer_los, growth[r.iso3]?.pop_growth_pct ?? 0, a);
}

export function networkOutlook(rs: Region[], a: Assumptions = DEFAULTS): OutlookTotals {
  const z = () => ({ extraBeds: 0, incineratedT: 0, recycledT: 0, kgPerPatient: 0, w: 0 });
  const t = { patientsToday: 0, patients2030: 0, bau: z(), eco: z(), todayIncineratedT: 0 };
  for (const r of rs) {
    const o = regionOutlook(r, a);
    t.patientsToday += o.patientsToday; t.patients2030 += o.patients2030; t.todayIncineratedT += o.todayIncineratedT;
    for (const k of ["bau", "eco"] as const) {
      t[k].extraBeds += o[k].extraBeds; t[k].incineratedT += o[k].incineratedT; t[k].recycledT += o[k].recycledT; t[k].w += o[k].wasteT;
    }
  }
  for (const k of ["bau", "eco"] as const) t[k].kgPerPatient = (t[k].w * 1000) / t.patients2030;
  return t;
}

// paired bars: grey = business as usual, mint = EcoWard path. Values are direct-labelled.
export function CompareRows({ rows }: { rows: { label: string; bau: number; eco: number; unit: string; d?: number; today?: number }[] }) {
  return (
    <div className="space-y-4">
      <div className="flex gap-4 text-[11px] text-muted">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#5d7268]" />Business as usual</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-mint" />EcoWard path</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-px bg-ink/60" />Today</span>
      </div>
      {rows.map((row) => {
        const max = Math.max(row.bau, row.eco, row.today ?? 0) || 1;
        return (
          <div key={row.label}>
            <div className="mb-1.5 text-[12.5px] text-ink">{row.label}</div>
            {(["bau", "eco"] as const).map((k) => (
              <div key={k} className="relative mb-1 flex items-center gap-2">
                <div className="relative h-3.5 flex-1">
                  <div className={`h-full rounded-r-[4px] ${k === "bau" ? "bg-[#5d7268]" : "bg-mint"}`} style={{ width: `${Math.max((row[k] / max) * 100, 0.8)}%` }} />
                  {row.today != null && <div className="absolute -top-0.5 h-[18px] w-px bg-ink/60" style={{ left: `${(row.today / max) * 100}%` }} />}
                </div>
                <div className="w-[92px] shrink-0 text-right font-display text-[13px] font-semibold text-ink">{fmt(row[k], row.d ?? 0)}{row.unit}</div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

export const horizonNote = (years = HORIZON_YEARS) =>
  `Population growth: World Bank SP.POP.GROW, 2020–24 average per country, held flat for ${years} years. Demand is assumed to grow with population; ageing (65+ share, also World Bank) would add more on top, so this is conservative. Business as usual keeps today's stays, 30% hazardous share and no recycling.`;

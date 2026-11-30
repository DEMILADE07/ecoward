// Region scorecard: a grade for how efficiently each region turns bed-days into care, and a
// quadrant that puts care pressure and waste opportunity on one picture.
// Everything here is built from observed data (stay length, readmissions), the AI pressure
// score and sourced factors. There's no measured recycling in the dataset, so recycling is
// shown as a potential (assumed), never as a grade.
import { regions, factors, growth, type Region } from "./data";
import { runScenario, DEFAULTS } from "./engine";
import { regionOutlook } from "@/components/Outlook";

const f = (name: string, income = "All") => {
  const rows = factors.filter((x) => x.factor === name && (x.income_group === income || x.income_group === "All"));
  return Number((rows.find((x) => x.income_group === income) ?? rows[0]).value);
};

export const HIGH_PRESSURE = 60;

export type Quadrant = "act" | "capacity" | "quick" | "monitor";
export const QUADRANTS: Record<Quadrant, { label: string; color: string; action: string; short: string }> = {
  act: { label: "Act now", color: "#f26b5b", short: "High pressure, longer stays than peers",
    action: "One action fixes both: review discharge pathways. Freed beds treat the backlog and every shorter stay cuts waste." },
  capacity: { label: "Fix capacity", color: "#f2b33d", short: "High pressure, stays already efficient",
    action: "Stays aren't the problem. Look at staffing, burnout and vacancies, and focus waste work on segregation and recycling." },
  quick: { label: "Green quick win", color: "#3ddc97", short: "Low pressure, longer stays than peers",
    action: "The easiest place to cut waste: there's room to shorten stays without a crisis. Start segregation and recycling pilots here." },
  monitor: { label: "Monitor", color: "#5d7268", short: "Low pressure, efficient stays",
    action: "Performing well. Share what works with peers and keep segregation on the WHO benchmark." },
};

const GRADES = [
  { g: "A", max: 0.85 }, { g: "B", max: 0.95 }, { g: "C", max: 1.05 }, { g: "D", max: 1.2 }, { g: "E", max: 1.4 }, { g: "F", max: Infinity },
];
export const GRADE_COLOR: Record<string, string> = { A: "#3ddc97", B: "#7fe5b6", C: "#93a89d", D: "#f2b33d", E: "#f28a4b", F: "#f26b5b" };

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const readmitPeer: Record<string, number> = {};
for (const inc of new Set(regions.map((r) => r.income))) readmitPeer[inc] = median(regions.filter((r) => r.income === inc).map((r) => r.readmit));

export type Score = ReturnType<typeof scoreRegion>;

export function scoreRegion(r: Region) {
  const kgPerBedDay = f("hazardous_kg_per_bed_day", r.income) / f("hazardous_share_ideal");
  const ratio = r.los / r.peer_los;
  const readmitGap = r.readmit - readmitPeer[r.income];
  // guardrail: short stays only count as efficient if patients aren't coming back
  const bounce = readmitGap > 2;
  let gi = GRADES.findIndex((x) => ratio <= x.max);
  if (bounce) gi = Math.min(gi + 1, GRADES.length - 1);
  const s = runScenario(r.beds, r.los, r.income, r.peer_los, DEFAULTS);
  // waste at stake if stays closed all the way to the peer median (bed-days × WHO kg per bed-day)
  const wasteAtStakeT = (Math.max(r.los_gap, 0) * s.admissions * kgPerBedDay) / 1000;
  const recyclablePotentialT = s.recycled / 1000;
  const ol = regionOutlook(r);
  const quadrant: Quadrant = r.pressure >= HIGH_PRESSURE ? (r.los_gap > 0 ? "act" : "capacity") : (r.los_gap > 0 ? "quick" : "monitor");
  return {
    id: r.id, grade: GRADES[gi].g, ratio, bounce, readmitGap, readmitPeer: readmitPeer[r.income],
    kgPerPatient: r.los * kgPerBedDay, kgPerPatientPeer: r.peer_los * kgPerBedDay,
    wasteAtStakeT, recyclablePotentialT, quadrant,
    growthPct: growth[r.iso3]?.pop_growth_pct ?? 0, bedsBau2030: ol.bau.extraBeds, bedsEco2030: ol.eco.extraBeds,
  };
}

export const scores: Record<number, Score> = Object.fromEntries(regions.map((r) => [r.id, scoreRegion(r)]));
export const quadrantCounts = (Object.keys(QUADRANTS) as Quadrant[]).reduce(
  (o, q) => ({ ...o, [q]: Object.values(scores).filter((s) => s.quadrant === q).length }), {} as Record<Quadrant, number>);

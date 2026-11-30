// EcoWard scenario engine (TypeScript port of src/scenario/engine.py — keep the two in sync).
import { factors } from "./data";

const DAYS = 91;
const f = (name: string, income = "All") => {
  const rows = factors.filter((x) => x.factor === name && (x.income_group === income || x.income_group === "All"));
  return Number((rows.find((x) => x.income_group === income) ?? rows[0]).value);
};

export type Assumptions = {
  occupancy: number;        // general bed occupancy (ASSUMED; not in dataset)
  losReduction: number;     // days
  dayDriven: number;        // share of waste that scales with bed-days
  currentHaz: number;       // share of waste currently sent as hazardous
  targetHaz: number;        // WHO ideal ~15%
  capture: number;          // recycling capture rate
  reuse: boolean;           // released beds treat backlog patients
};
export const DEFAULTS: Assumptions = { occupancy: 0.75, losReduction: 0.5, dayDriven: 0.6, currentHaz: 0.3, targetHaz: 0.15, capture: 0.5, reuse: true };

export function runScenario(beds: number, los: number, income: string, peerLos: number, a: Assumptions) {
  const hz = f("hazardous_kg_per_bed_day", income);
  const ideal = f("hazardous_share_ideal");
  const recShare = f("recyclable_share_of_general");
  const cInc = f("co2e_kg_per_kg_incinerated"), cGen = f("co2e_kg_per_kg_general"), cRec = f("co2e_kg_per_kg_recycled");

  const bedDays = beds * a.occupancy * DAYS;
  const admissions = bedDays / los;
  const kgPerBedDay = hz / ideal;
  const waste0 = bedDays * kgPerBedDay;

  const newLos = Math.max(los - a.losReduction, Math.min(los, peerLos));
  const released = admissions * (los - newLos);
  const avoided = released * kgPerBedDay * a.dayDriven;
  const extraPatients = newLos > 0 ? released / newLos : 0;
  const wasteAfterA = a.reuse ? waste0 : waste0 - avoided;

  const hazBefore = waste0 * a.currentHaz;
  const hazAfter = wasteAfterA * a.targetHaz;
  const generalAfter = wasteAfterA - hazAfter;
  const recycled = generalAfter * recShare * a.capture;
  const movedOutHaz = Math.max(wasteAfterA * a.currentHaz - hazAfter, 0);

  // CO2e (Rizan et al. 2021) and disposal cost (NHS prices, shown in USD)
  const co2 = (h: number, g: number, r: number) => h * cInc + g * cGen + r * cRec;
  const co2Before = co2(hazBefore, waste0 - hazBefore, 0);
  const co2After = co2(hazAfter, generalAfter - recycled, recycled);
  const usd = f("usd_per_gbp") / 1000;
  const pInc = f("cost_gbp_per_t_incinerated") * usd, pGen = f("cost_gbp_per_t_general") * usd, pRec = f("cost_gbp_per_t_recycled") * usd;
  const cost = (h: number, g: number, r: number) => h * pInc + g * pGen + r * pRec;
  const costSaved = cost(hazBefore, waste0 - hazBefore, 0) - cost(hazAfter, generalAfter - recycled, recycled);

  return {
    bedDays, admissions, waste0, kgPerBedDay, newLos, released, avoided, extraPatients,
    perPatientBefore: waste0 / admissions,
    perPatientAfter: a.reuse ? waste0 / (admissions + extraPatients) : wasteAfterA / admissions,
    movedOutHaz, recycled, co2Saved: co2Before - co2After, costSaved,
    carsEquivalent: (co2Before - co2After) / 1000 / f("co2e_t_per_car_year") * 4, // quarterly saving, annualised
    streams: {
      before: { hazardous: hazBefore / 1000, general: (waste0 - hazBefore) / 1000, recycled: 0 },
      after: { hazardous: hazAfter / 1000, general: (generalAfter - recycled) / 1000, recycled: recycled / 1000 },
    },
    usedFactors: { hz, ideal, recShare },
  };
}

// ---------- 2030 outlook: a growing population on today's beds ----------
// Demand grows with population (World Bank 2020–24 average growth, held flat to 2030).
// Business as usual keeps today's stay length, segregation and zero recycling, so every
// extra patient needs more beds and adds incinerated waste. The EcoWard path applies the
// same plan as the planner. Ageing would add demand on top; it's shown, not modelled.
export const HORIZON_YEARS = 6; // 2024 → 2030

export function outlook2030(beds: number, los: number, income: string, peerLos: number, growthPct: number, a: Assumptions) {
  const s = runScenario(beds, los, income, peerLos, a);
  const recShare = f("recyclable_share_of_general");
  const D = (1 + growthPct / 100) ** HORIZON_YEARS;
  const patients = s.admissions * D;                 // per quarter in 2030
  const bedsFor = (stay: number) => (patients * stay) / (a.occupancy * DAYS);
  const kgPer = (stay: number) => s.kgPerBedDay * stay; // waste follows bed-days
  const bauWaste = patients * kgPer(los), ecoWaste = patients * kgPer(s.newLos);
  const ecoRecycled = ecoWaste * (1 - a.targetHaz) * recShare * a.capture;
  return {
    demandFactor: D,
    patientsToday: s.admissions, patients2030: patients,
    bau: { bedsNeeded: bedsFor(los), extraBeds: Math.max(bedsFor(los) - beds, 0), wasteT: bauWaste / 1000,
      incineratedT: (bauWaste * a.currentHaz) / 1000, recycledT: 0, kgPerPatient: kgPer(los) },
    eco: { bedsNeeded: bedsFor(s.newLos), extraBeds: Math.max(bedsFor(s.newLos) - beds, 0), wasteT: ecoWaste / 1000,
      incineratedT: (ecoWaste * a.targetHaz) / 1000, recycledT: ecoRecycled / 1000, kgPerPatient: kgPer(s.newLos),
      recyclingRate: ecoRecycled / ecoWaste },
    todayIncineratedT: (s.waste0 * a.currentHaz) / 1000,
  };
}

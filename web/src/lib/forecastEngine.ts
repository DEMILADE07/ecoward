// Runs EcoWard's trained LightGBM forecasting models in the browser.
// The trees are exported by src/export/export_model.py and reproduce the published forecasts exactly.
import lgbmJson from "@/data/lgbm.json";

type Tree = { root: number; f: number[]; t: number[]; l: number[]; r: number[]; d: number[]; m: number[]; v: number[]; iv: number[] };
type Target = { unit: string; interval_80: [number, number]; mae: number; trees: Tree[] };
const M = lgbmJson as unknown as { features: string[]; labels: string[]; ops: string[]; wf: string[]; targets: Record<string, Target> };

export const OPS = M.ops; // 8 quarterly measures
export const SURVEY = M.wf.map((c) => c.replace("_known", "")); // latest staff survey
export type TargetKey = "elective_wait_weeks" | "icu_occupancy_pct";

export const COL_LABEL: Record<string, string> = {
  icu_occupancy_pct: "ICU occupancy %", ed_4hr_pct: "ED seen in 4 hrs %", elective_wait_weeks: "Elective wait (weeks)",
  respiratory_illness_pct: "Respiratory illness %", avg_length_of_stay_days: "Avg stay (days)", readmission_30d_pct: "30-day readmissions %",
  beds_per_1000: "Beds per 1,000", excess_mortality_per_100k: "Excess deaths per 100k",
  vacancy_rate_pct: "Staff vacancy %", burnout_index: "Burnout index (0–100)", doctors_per_1000: "Doctors per 1,000", nurses_per_1000: "Nurses per 1,000",
};

const nice = (n: string) => n.replace(/^elective wait weeks/, "Elective wait").replace(/^burnout index \(latest staff survey\)/, "Staff burnout (survey)")
  .replace(/^vacancy rate pct \(latest staff survey\)/, "Staff vacancies (survey)").replace(/^doctors per 1000 \(latest staff survey\)/, "Doctors per 1,000 (survey)")
  .replace(/^nurses per 1000 \(latest staff survey\)/, "Nurses per 1,000 (survey)").replace(/^icu occupancy pct/, "ICU occupancy").replace(/^ed 4hr pct/, "ED 4-hour %")
  .replace(/^excess mortality per 100k/, "Excess deaths").replace(/^respiratory illness pct/, "Respiratory illness").replace(/^avg length of stay days/, "Length of stay")
  .replace(/^readmission 30d pct/, "Readmissions").replace(/^beds per 1000/, "Beds per 1,000");

/** rows: oldest → newest quarter, each a map of the 8 measures (NaN when blank). */
export function buildFeatures(rows: Record<string, number>[], survey: Record<string, number>): number[] {
  const n = rows.length, at = (k: number, c: string) => (k >= 0 && k < n ? rows[k][c] : NaN);
  const x: number[] = [];
  for (const c of OPS) {
    const cur = at(n - 1, c);
    const last4 = rows.slice(-4).map((r) => r[c]).filter((v) => Number.isFinite(v));
    x.push(cur, cur - at(n - 2, c), at(n - 2, c) - at(n - 3, c), last4.length >= 2 ? last4.reduce((a, b) => a + b, 0) / last4.length : NaN);
  }
  for (const c of SURVEY) x.push(survey[c]);
  return x;
}

function goLeft(tr: Tree, i: number, v: number) {
  const miss = tr.m[i];
  if (Number.isNaN(v)) { if (miss === 2) return tr.d[i] === 1; v = 0; }
  if (miss === 1 && v === 0) return tr.d[i] === 1;
  return v <= tr.t[i];
}

/** Predicted change + per-feature path contributions (Saabas: credit each split with the change in expected value). */
function runTrees(trees: Tree[], x: number[]) {
  const contrib = new Array(x.length).fill(0);
  let change = 0, base = 0;
  for (const tr of trees) {
    if (tr.root < 0) { change += tr.v[-tr.root - 1]; base += tr.v[-tr.root - 1]; continue; }
    let i = tr.root, val = tr.iv[i];
    base += val;
    for (;;) {
      const nxt = goLeft(tr, i, x[tr.f[i]]) ? tr.l[i] : tr.r[i];
      const nv = nxt < 0 ? tr.v[-nxt - 1] : tr.iv[nxt];
      contrib[tr.f[i]] += nv - val;
      if (nxt < 0) { change += nv; break; }
      i = nxt; val = nv;
    }
  }
  return { change, base, contrib };
}

export function forecast(rows: Record<string, number>[], survey: Record<string, number>, target: TargetKey) {
  const T = M.targets[target];
  const x = buildFeatures(rows, survey);
  const { change, base, contrib } = runTrees(T.trees, x);
  const current = rows[rows.length - 1][target];
  const value = current + change;
  const reasons = contrib.map((v, k) => ({ name: nice(M.labels[k]), v })).filter((r) => Math.abs(r.v) > 1e-6)
    .sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 6);
  return { current, value, change, base, lo: value + T.interval_80[0], hi: value + T.interval_80[1], unit: T.unit, mae: T.mae, reasons, trees: T.trees.length };
}

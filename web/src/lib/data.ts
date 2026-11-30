import regionsJson from "@/data/regions.json";
import seriesJson from "@/data/series.json";
import driversJson from "@/data/drivers.json";
import countriesJson from "@/data/countries.json";
import insightsJson from "@/data/insights.json";
import modelJson from "@/data/model.json";
import factorsJson from "@/data/factors.json";
import realityJson from "@/data/reality.json";
import growthJson from "@/data/growth.json";

export type Region = {
  id: number; code: string; name: string; country: string; iso3: string; income: string; who: string;
  area: string; pop_k: number; hospitals: number; beds: number; beds_per_1000: number;
  icu: number; ed: number; wait: number; los: number; readmit: number; spend: number; resp: number;
  burnout: number; vacancy: number; nurses: number; doctors: number;
  fc_wait: number; fc_wait_lo: number; fc_wait_hi: number; fc_icu: number; fc_icu_lo: number; fc_icu_hi: number;
  peer_los: number; los_gap: number; pressure: number; eco: number;
};
export type Country = {
  country: string; iso3: string; income: string; who: string; eu: boolean; pressure: number; fc_wait: number;
  wait_2019: number; wait_2024: number; icu_pre: number; icu_acute: number; los: number; regions: number;
};
export type Factor = { factor: string; income_group: string; value: number; unit: string; status: string; source: string; notes: string };

export const regions = regionsJson as Region[];
export const countries = countriesJson as Country[];
export const series = seriesJson as unknown as {
  quarters: string[]; phases: string[];
  regions: Record<string, { wait: number[]; icu: number[]; ed: number[]; los: number[]; readmit: number[] }>;
};
export const drivers = driversJson as unknown as Record<string, { wait: [string, number][]; icu: [string, number][] }>;
export const insights = insightsJson as any; // eslint-disable-line @typescript-eslint/no-explicit-any
export const model = modelJson as any; // eslint-disable-line @typescript-eslint/no-explicit-any
export const factors = factorsJson as unknown as Factor[];
export const reality = realityJson as any; // eslint-disable-line @typescript-eslint/no-explicit-any
export type Growth = { country: string; pop_growth_pct: number; growth_years: string; age65_share_pct: number; age65_year: number; age65_share_10y_ago: number };
export const growth = growthJson as Record<string, Growth>;

export const regionById = (id: number) => regions.find((r) => r.id === id)!;
export const topPriority = [...regions].filter((r) => r.los_gap > 0).sort((a, b) => b.pressure - a.pressure);

export const ISO_NUM: Record<string, string> = {
  GBR: "826", IRL: "372", FRA: "250", DEU: "276", NLD: "528", AUT: "040", CHE: "756", SWE: "752", NOR: "578",
  DNK: "208", FIN: "246", ESP: "724", ITA: "380", TUR: "792", USA: "840", CAN: "124", BRA: "076", MEX: "484",
  AUS: "036", NZL: "554", JPN: "392", KOR: "410", CHN: "156", ZAF: "710", NGA: "566", KEN: "404", ETH: "231",
  UGA: "800", MWI: "454", RWA: "646", IND: "356", EGY: "818",
};

export const FOOTER = "Synthetic data — organisers' simulated scenario, not real-world performance.";

export const fmt = (n: number, d = 0) =>
  n.toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
export const signed = (n: number, d = 1) => (n > 0 ? "+" : n < 0 ? "−" : "±") + fmt(Math.abs(n), d);

"use client";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Globe2, MapPin, SlidersHorizontal, ShieldCheck, Search, Award } from "lucide-react";
import Scorecard from "@/components/Scorecard";
import Overview from "@/components/Overview";
import RegionView from "@/components/RegionView";
import Planner from "@/components/Planner";
import ModelView from "@/components/ModelView";
import { regions, regionById, topPriority } from "@/lib/data";

const TABS = [
  { k: "overview", label: "System overview", icon: Globe2 },
  { k: "scores", label: "Scorecards", icon: Award },
  { k: "region", label: "Region deep-dive", icon: MapPin },
  { k: "planner", label: "Waste planner", icon: SlidersHorizontal },
  { k: "model", label: "How the AI works", icon: ShieldCheck },
] as const;
type TabK = (typeof TABS)[number]["k"];

export default function Dashboard() {
  const [tab, setTab] = useState<TabK>("overview");
  const [selId, setSelId] = useState(topPriority[0].id);
  const sel = regionById(selId);
  const [country, setCountry] = useState(sel.iso3);
  const [q, setQ] = useState("");

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const r = Number(p.get("r")); const t = p.get("tab") as TabK | null;
    if (r && regions.some((x) => x.id === r)) { setSelId(r); setCountry(regionById(r).iso3); }
    if (t && TABS.some((x) => x.k === t)) setTab(t);
  }, []);
  useEffect(() => { window.history.replaceState(null, "", `?tab=${tab}&r=${selId}`); }, [tab, selId]);

  const pick = (id: number) => { setSelId(id); setCountry(regionById(id).iso3); if (tab === "overview") setTab("region"); };
  const pickCountry = (iso: string) => {
    setCountry(iso);
    const best = regions.filter((r) => r.iso3 === iso).sort((a, b) => b.pressure - a.pressure)[0];
    setSelId(best.id);
  };
  const matches = useMemo(() => q.length < 2 ? [] : regions.filter((r) => (r.name + r.country + r.code).toLowerCase().includes(q.toLowerCase())).slice(0, 8), [q]);
  const countryRegions = regions.filter((r) => r.iso3 === country).sort((a, b) => b.pressure - a.pressure);

  return (
    <main className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6">
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1">
          {TABS.map((t) => (
            <button key={t.k} onClick={() => setTab(t.k)}
              className={`relative flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-medium transition ${tab === t.k ? "text-bg" : "text-muted hover:text-ink"}`}>
              {tab === t.k && <motion.span layoutId="tab" className="absolute inset-0 rounded-xl bg-mint" transition={{ type: "spring", bounce: 0.2, duration: 0.5 }} />}
              <t.icon size={15} className="relative" /><span className="relative">{t.label}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={selId} onChange={(e) => setSelId(Number(e.target.value))}
            className="rounded-xl border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-mint/50">
            {countryRegions.map((r) => <option key={r.id} value={r.id}>{r.name} · {r.pressure}</option>)}
          </select>
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search 212 regions…"
              className="w-56 rounded-xl border border-line bg-surface py-2 pl-9 pr-3 text-sm outline-none placeholder:text-faint focus:border-mint/50" />
            {matches.length > 0 && (
              <div className="absolute right-0 z-20 mt-1 w-72 overflow-hidden rounded-xl border border-line bg-surface-2 shadow-2xl">
                {matches.map((r) => (
                  <button key={r.id} onClick={() => { pick(r.id); setQ(""); }} className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-white/5">
                    <span>{r.name}</span><span className="text-coral">{r.pressure}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div key={tab} className="fade-in">
          {tab === "overview" && <Overview sel={sel} setSel={pick} country={country} setCountry={pickCountry} />}
          {tab === "scores" && <Scorecard sel={sel} setSel={(id) => { setSelId(id); setCountry(regionById(id).iso3); }} />}
          {tab === "region" && <RegionView r={sel} />}
          {tab === "planner" && <Planner r={sel} />}
          {tab === "model" && <ModelView r={sel} />}
      </div>

      {tab !== "planner" && tab !== "overview" && tab !== "scores" && (
        <div className="mt-6 flex justify-end">
          <button onClick={() => setTab(tab === "region" ? "planner" : "overview")} className="rounded-xl bg-mint px-4 py-2 text-sm font-semibold text-bg">
            {tab === "region" ? "Plan waste reduction for this region →" : "← Back to overview"}
          </button>
        </div>
      )}
    </main>
  );
}

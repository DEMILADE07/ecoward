"use client";
import Link from "next/link";
import { ArrowRight, Activity, Clock4, Users, BedDouble, Brain, Search, Recycle, FileCheck2, ShieldCheck, Database, TrendingUp } from "lucide-react";
import { networkOutlook, CompareRows, horizonNote } from "@/components/Outlook";
import Image from "next/image";
import { Counter, Reveal, Footnote } from "@/components/ui";
import { regions, insights, model, growth, topPriority } from "@/lib/data";
import { scores, QUADRANTS, GRADE_COLOR } from "@/lib/score";
import { runScenario, DEFAULTS } from "@/lib/engine";

const F = insights.findings;
const ev = model.eval.targets;

// Network-wide scenario: every region whose stays exceed its income-group peer median, default assumptions.
const gapRegions = regions.filter((r) => r.los_gap > 0);
const agg = gapRegions.reduce((s, r) => {
  const o = runScenario(r.beds, r.los, r.income, r.peer_los, DEFAULTS);
  return { bedDays: s.bedDays + o.released, patients: s.patients + o.extraPatients, haz: s.haz + o.movedOutHaz / 1000, rec: s.rec + o.recycled / 1000,
    co2: s.co2 + o.co2Saved / 1000, usd: s.usd + o.costSaved };
}, { bedDays: 0, patients: 0, haz: 0, rec: 0, co2: 0, usd: 0 });

// 2030: every region, World Bank population trend, business as usual vs the EcoWard plan
const out = networkOutlook(regions);
const by2030 = (g: number) => ((1 + g / 100) ** 6 - 1) * 100;
const fastest = Object.values(growth).sort((a, b) => b.pop_growth_pct - a.pop_growth_pct).slice(0, 3);
const ageing = Object.values(growth).filter((g) => g.age65_share_pct > g.age65_share_10y_ago).length;

// the hero / persona region: today's #1 priority
const star = topPriority[0];
const starScore = scores[star.id];
const ticker = [...regions].sort((a, b) => b.pressure - a.pressure).slice(0, 18);

const fmtK = (n: number) => Math.round(n).toLocaleString("en-GB");

export default function Home() {
  return (
    <main className="relative overflow-hidden">
      <div className="grid-bg pointer-events-none absolute inset-x-0 top-0 h-[720px]" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-mint/10 blur-[120px]" />

      {/* HERO */}
      <section className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:pt-24">
        <div>
          <Reveal>
            <div className="pill tag-obs mb-5">10Alytics Hackathon · Track 1 Health · SDG 12</div>
            <h1 className="font-display text-[44px] font-semibold leading-[1.02] tracking-tight sm:text-6xl">
              Predict the pressure.<br /><span className="text-gradient">Prevent the waste.</span>
            </h1>
            <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-muted">
              EcoWard is an AI planning tool for health authorities. It forecasts where capacity will strain next quarter,
              explains why, and turns that warning into a waste-prevention and recycling plan — so systems treat more
              patients with fewer resources.
            </p>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/dashboard" className="group inline-flex items-center gap-2 rounded-xl bg-mint px-5 py-3 font-semibold text-bg transition hover:bg-[#5ef0b0]">
                Open the dashboard <ArrowRight size={18} className="transition group-hover:translate-x-0.5" />
              </Link>
              <Link href="/insights" className="inline-flex items-center gap-2 rounded-xl border border-line px-5 py-3 font-medium text-ink hover:bg-white/5">
                Read the board insights
              </Link>
            </div>
          </Reveal>
          <Reveal delay={0.2}>
            <div className="mt-10 grid max-w-xl grid-cols-3 gap-4 border-t border-line pt-6">
              <div><div className="font-display text-3xl font-semibold"><Counter to={212} /></div><div className="text-xs text-muted">health-system regions</div></div>
              <div><div className="font-display text-3xl font-semibold"><Counter to={32} /></div><div className="text-xs text-muted">countries · 28 quarters</div></div>
              <div><div className="font-display text-3xl font-semibold text-mint"><Counter to={ev.elective_wait_weeks.lightgbm_vs_best_baseline_pct} decimals={1} suffix="%" /></div><div className="text-xs text-muted">more accurate wait forecasts than best rule</div></div>
            </div>
          </Reveal>
        </div>
        <Reveal delay={0.15}>
          <div className="relative h-[440px] overflow-hidden rounded-[28px] border border-line sm:h-[540px]">
            <Image src="/img/hero.jpg" alt="A nurse checking on a colleague on a hospital ward" fill priority sizes="(min-width: 1024px) 560px, 100vw" className="object-cover object-[60%_center]" />
            <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/20 to-transparent" />
            <div className="absolute left-4 top-4 rounded-2xl border border-white/10 bg-bg/70 px-4 py-3 backdrop-blur-md sm:left-5 sm:top-5">
              <div className="text-[10px] font-semibold uppercase tracking-[.18em] text-muted">Scorecard</div>
              <div className="mt-0.5 flex items-center gap-2.5">
                <span className="font-display text-3xl font-bold" style={{ color: GRADE_COLOR[starScore.grade] }}>{starScore.grade}</span>
                <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: `${QUADRANTS[starScore.quadrant].color}26`, color: QUADRANTS[starScore.quadrant].color }}>{QUADRANTS[starScore.quadrant].label}</span>
              </div>
            </div>
            <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-white/10 bg-bg/75 p-4 backdrop-blur-md sm:inset-x-5 sm:bottom-5 sm:p-5">
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[.18em]"><span className="text-coral">AI forecast · next quarter</span><span className="text-muted">{star.name}</span></div>
              <div className="mt-2 grid grid-cols-3 gap-3">
                <div><div className="font-display text-2xl font-semibold sm:text-3xl">{star.pressure}<span className="text-sm text-muted">/100</span></div><div className="text-[11px] text-muted">pressure</div></div>
                <div><div className="font-display text-2xl font-semibold sm:text-3xl">{star.fc_wait.toFixed(1)}<span className="text-sm text-muted"> wks</span></div><div className="text-[11px] text-muted">elective wait</div></div>
                <div><div className="font-display text-2xl font-semibold text-mint sm:text-3xl">{fmtK(starScore.wasteAtStakeT)}<span className="text-sm text-muted"> t</span></div><div className="text-[11px] text-muted">waste at stake / qtr</div></div>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* TICKER */}
      <div className="relative overflow-hidden border-y border-line bg-surface/60 py-2.5 font-mono text-[12px]">
        <div className="ticker flex w-max gap-8 whitespace-nowrap">
          {[...ticker, ...ticker].map((r, i) => {
            const sc = scores[r.id];
            return <span key={i} className="text-muted">{r.name} <b style={{ color: GRADE_COLOR[sc.grade] }}>{sc.grade}</b> · <span style={{ color: QUADRANTS[sc.quadrant].color }}>{QUADRANTS[sc.quadrant].label}</span> · {r.pressure}</span>;
          })}
        </div>
      </div>

      {/* PERSONA */}
      <section className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <Reveal>
          <div className="grid items-center gap-8 lg:grid-cols-[380px_1fr]">
            <div className="relative h-[420px] overflow-hidden rounded-[28px] border border-line">
              <Image src="/img/persona.jpg" alt="A health worker in green scrubs" fill sizes="(min-width: 1024px) 380px, 100vw" className="object-cover object-top" />
              <div className="absolute inset-0 bg-gradient-to-t from-bg/80 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-4 text-[11px] text-ink/80">Illustrative user</div>
            </div>
            <div>
              <div className="font-mono text-[12px] uppercase tracking-[.18em] text-mint">Meet Ana · regional care director</div>
              <h2 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{(star.pop_k / 1000).toFixed(1)}M people. One board meeting.<br /><span className="text-gradient">Two questions she can&apos;t answer yet.</span></h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">Ana runs capacity for {star.name}, the region with the highest pressure among those that keep patients longer than their peers. Every quarter her board asks the same two things, and today the answers live in separate spreadsheets.</p>
              <div className="mt-6 overflow-hidden rounded-2xl border border-line">
                <div className="grid grid-cols-[1fr_1fr_1.2fr] bg-mint/10 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[.14em] text-mint"><span>The question</span><span>Today</span><span>With EcoWard</span></div>
                {[
                  ["Where will we run out of beds next quarter?", "Last quarter's report", `A forecast: ${star.fc_wait.toFixed(1)}-week waits, pressure ${star.pressure}/100`],
                  ["What can we stop burning?", "No waste numbers at all", `Grade ${starScore.grade}, ${fmtK(starScore.wasteAtStakeT)} t a quarter at stake, a plan with CO₂e and cost`],
                  ["How do we cope as the population grows?", "Build more beds", `${fmtK(starScore.bedsBau2030)} new beds by 2030 under business as usual, ${fmtK(starScore.bedsEco2030)} with the plan`],
                ].map(([q, a, b]) => (
                  <div key={q} className="grid grid-cols-[1fr_1fr_1.2fr] gap-3 border-t border-line px-4 py-3 text-[13px]">
                    <span className="font-medium text-ink">{q}</span><span className="text-muted">{a}</span><span className="text-mint">{b}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* IMPACT BAND */}
      <section className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal>
          <div className="card glow grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_2fr]">
            <div>
              <div className="pill tag-ass mb-3">Scenario · per quarter</div>
              <h2 className="font-display text-2xl font-semibold tracking-tight">What if every over-staying region closed half a day of its gap?</h2>
              <p className="mt-2 text-sm text-muted">{gapRegions.length} regions keep patients longer than their income-group peers. EcoWard's planner applies a 0.5-day reduction (capped at the peer median) plus WHO-guided waste segregation.</p>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {[
                { v: agg.bedDays / 1e6, d: 2, s: "M", l: "bed-days released" },
                { v: agg.patients / 1e6, d: 2, s: "M", l: "extra patients treated, no new beds" },
                { v: agg.haz / 1e3, d: 1, s: "k t", l: "waste moved out of incineration" },
                { v: agg.rec / 1e3, d: 1, s: "k t", l: "material recycled instead of burned" },
                { v: agg.co2 / 1e3, d: 0, s: "k t", l: "CO₂e avoided (Rizan 2021 factors)", c: "text-sky" },
                { v: agg.usd / 1e6, d: 1, s: "M", p: "$", l: "disposal cost saved (NHS prices)", c: "text-sky" },
              ].map((k) => (
                <div key={k.l} className="rounded-2xl bg-white/[.03] p-4">
                  <div className={`font-display text-3xl font-semibold ${k.c ?? "text-mint"}`}><Counter to={k.v} decimals={k.d} prefix={k.p ?? ""} suffix={k.s} /></div>
                  <div className="mt-1 text-xs leading-snug text-muted">{k.l}</div>
                </div>
              ))}
            </div>
          </div>
          <Footnote extra="Scenario outputs are conditional on stated assumptions, not predicted intervention effects." />
        </Reveal>
      </section>


      {/* GROWTH + WASTE HIERARCHY */}
      <section className="relative mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <Reveal>
          <div className="card grid gap-8 p-6 sm:p-8 lg:grid-cols-[1fr_1.1fr]">
            <div>
              <div className="pill tag-ai mb-3">2030 outlook · World Bank population data</div>
              <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">More patients every year. <span className="text-gradient">Less waste anyway.</span></h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                At their current growth rates, these 32 populations add <b className="text-ink">{(((out.patients2030 - out.patientsToday) / 1e6)).toFixed(1)}M patients a quarter</b> by 2030.
                Growth is fastest in {fastest.map((g, i) => <span key={g.country}>{i ? (i === fastest.length - 1 ? " and " : ", ") : ""}{g.country} (+{by2030(g.pop_growth_pct).toFixed(0)}%)</span>)}, and {ageing} of 32 countries are ageing.
                Business as usual meets that with new beds and more burning. EcoWard follows the waste hierarchy instead:
              </p>
              <ol className="mt-5 space-y-3">
                {[
                  { img: "/img/prevent.jpg", t: "Prevent", d: `Close avoidable stay gaps so today's beds take the growth. ${Math.round((out.bau.extraBeds - out.eco.extraBeds) / 1000)}k fewer new beds needed by 2030, and fewer bed-days (and less waste) per patient.` },
                  { img: "/img/segregate.jpg", t: "Segregate", d: "Only truly hazardous waste (WHO: ~15%) goes to the incinerator, not 30%. Incineration is the most carbon-heavy route by far." },
                  { img: "/img/recycle.jpg", t: "Recycle", d: `Capture half of the recyclable packaging, paper, plastics, glass and metal: ${Math.round(out.eco.recycledT / 1000)}k t a quarter recycled instead of burned.` },
                ].map((x, i) => (
                  <li key={x.t} className="flex gap-3">
                    <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-line"><Image src={x.img} alt="" fill sizes="80px" className="object-cover" /></div>
                    <div><div className="text-sm font-semibold">{i + 1} · {x.t}</div><p className="text-[13px] leading-relaxed text-muted">{x.d}</p></div>
                  </li>
                ))}
              </ol>
            </div>
            <div className="flex flex-col justify-center">
              <div className="mb-4 flex items-center gap-2 text-sm font-semibold"><TrendingUp size={16} className="text-sky" />All 212 regions in 2030, per quarter</div>
              <CompareRows rows={[
                { label: "New beds needed by 2030", bau: out.bau.extraBeds, eco: out.eco.extraBeds, unit: "" },
                { label: "Waste incinerated (t)", bau: out.bau.incineratedT, eco: out.eco.incineratedT, unit: " t", today: out.todayIncineratedT },
                { label: "Waste recycled (t)", bau: out.bau.recycledT, eco: out.eco.recycledT, unit: " t" },
              ]} />
              <div className="mt-5 rounded-2xl bg-mint/10 p-4 text-sm">
                <b className="font-display text-2xl text-mint">{Math.round((1 - out.eco.incineratedT / out.todayIncineratedT) * 100)}% less</b>
                <span className="text-muted"> waste incinerated than today, while treating {(((out.patients2030 - out.patientsToday) / 1e6)).toFixed(1)}M more patients a quarter.</span>
              </div>
            </div>
          </div>
          <Footnote extra={horizonNote()} />
        </Reveal>
      </section>

      {/* DATA FOUNDATION */}
      <section className="relative mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <Reveal>
          <Link href="/data" className="card group grid gap-5 p-6 transition hover:border-mint/40 sm:p-7 lg:grid-cols-[1.2fr_1fr_1fr_1fr] lg:items-center">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-mint"><Database size={16} />Built on their data + the real world</div>
              <p className="mt-2 text-[13px] leading-relaxed text-muted">All 5 organiser tables drive the forecasts. Seven external sources add what the dataset can&apos;t: population growth, waste, carbon and cost. <span className="text-ink group-hover:text-mint">See every source →</span></p>
            </div>
            {[
              [<Counter key="a" to={7696} />, "organiser rows: 212 regions × 28 quarters + staff surveys"],
              [<Counter key="b" to={2480} />, "World Bank observations pulled for the same 32 countries"],
              [<>r = <Counter key="c" to={0.99} decimals={2} /></>, "match between the scenario and World Bank beds and spending"],
            ].map(([n, t], i) => (
              <div key={i} className="border-line lg:border-l lg:pl-6"><div className="font-display text-3xl font-semibold">{n}</div><div className="mt-1 text-xs leading-snug text-muted">{t}</div></div>
            ))}
          </Link>
        </Reveal>
      </section>

      {/* PROBLEM */}
      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
        <Reveal>
          <div className="relative flex min-h-[300px] items-end overflow-hidden rounded-[28px] border border-line p-6 sm:min-h-[360px] sm:p-10">
            <Image src="/img/overflow.jpg" alt="Rows of patient beds filling an overflow ward" fill sizes="(min-width: 1280px) 1232px, 100vw" className="object-cover grayscale" />
            <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/70 to-bg/10" />
            <div className="relative">
              <h2 className="max-w-2xl font-display text-3xl font-semibold tracking-tight sm:text-5xl">The pandemic is over. The pressure isn&apos;t.</h2>
              <p className="mt-3 max-w-2xl text-ink/80">What the organisers&apos; 32-country data shows, and why capacity and waste have to be planned together.</p>
            </div>
          </div>
        </Reveal>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Clock4, n: `+${Math.round(F.wait_pct_change_median)}%`, t: "Elective waits, 2019 → 2021", d: `Median country wait rose from ${F.wait_2019} to ${F.wait_2021} weeks. Only ${F.wait_similar_count}/32 moved by a similar amount.` },
            { icon: Activity, n: `${F.ed_low_value}%`, t: `ED 4-hour low, ${F.ed_low_quarter}`, d: `The emergency trough came in recovery, not the acute phase — ${(F.ed_pre_mean - F.ed_low_value).toFixed(1)} pts below pre-pandemic.` },
            { icon: Users, n: `${F.burnout_by_year["2022"]}`, t: "Staff burnout peak (2022)", d: `Vacancies rise with burnout (r = ${F.vac_burnout_r}). Burnout is our wait model's #2 predictor.` },
            { icon: BedDouble, n: "−5.8%", t: "Beds per 1,000, 2018 → 2024", d: "Fewer beds, rising spend: every avoidable bed-day — and its waste — matters more." },
          ].map((c, i) => (
            <Reveal key={c.t} delay={i * 0.06}>
              <div className="card h-full p-5">
                <c.icon size={18} className="text-mint" />
                <div className="mt-4 font-display text-4xl font-semibold tracking-tight">{c.n}</div>
                <div className="mt-1 text-sm font-medium">{c.t}</div>
                <p className="mt-2 text-[13px] leading-relaxed text-muted">{c.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* HOW */}
      <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
        <Reveal><h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">One journey from warning to waste plan</h2></Reveal>
        <div className="mt-10 grid gap-4 lg:grid-cols-4">
          {[
            { icon: Brain, t: "Predict", d: "LightGBM forecasts next-quarter elective waits and ICU occupancy for all 212 regions, tested on quarters it never saw." },
            { icon: Search, t: "Explain", d: "TreeSHAP shows which signals pushed each forecast — burnout, last quarter's trend, excess mortality — without claiming causes." },
            { icon: Recycle, t: "Prevent & recycle", d: "Close length-of-stay gaps to peers, then segregate and recycle what remains. No double counting, assumptions on screen." },
            { icon: FileCheck2, t: "Act", d: "Export a board-ready brief separating what the data show, what the AI predicts, and what still needs local validation." },
          ].map((s, i) => (
            <Reveal key={s.t} delay={i * 0.07}>
              <div className="card relative h-full p-6">
                <div className="absolute right-5 top-5 font-display text-5xl font-semibold text-white/[.05]">0{i + 1}</div>
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-mint/12 text-mint"><s.icon size={20} /></div>
                <div className="mt-5 font-display text-xl font-semibold">{s.t}</div>
                <p className="mt-2 text-[13px] leading-relaxed text-muted">{s.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* SDG + TRUST */}
      <section className="mx-auto grid max-w-7xl gap-4 px-4 pb-24 sm:px-6 lg:grid-cols-2">
        <Reveal>
          <div className="card h-full p-7">
            <div className="pill tag-obs">SDG 12 · Responsible consumption & production</div>
            <div className="mt-5 grid gap-3">
              {[
                ["12.2", "Efficient use of resources", "Fewer avoidable bed-days per patient treated"],
                ["12.4", "Safe management of hazardous waste", "Only truly hazardous waste goes to incineration"],
                ["12.5", "Reduce, reuse, recycle", "Recyclable material captured instead of burned"],
                ["12.7", "Sustainable procurement", "Treat the backlog with existing beds, not new builds"],
              ].map(([n, t, d]) => (
                <div key={n} className="flex gap-4 rounded-xl bg-white/[.03] p-3">
                  <div className="font-display text-lg font-semibold text-mint">{n}</div>
                  <div><div className="text-sm font-medium">{t}</div><div className="text-xs text-muted">{d}</div></div>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
        <Reveal delay={0.08}>
          <div className="card h-full p-7">
            <div className="flex items-center gap-2 text-mint"><ShieldCheck size={18} /><span className="text-sm font-semibold">Honest AI, by design</span></div>
            <h3 className="mt-4 font-display text-2xl font-semibold">We publish where the model wins — and where it doesn't.</h3>
            <div className="mt-6 space-y-4 text-sm">
              <div className="flex items-baseline justify-between border-b border-line pb-3"><span className="text-muted">Elective-wait error (AI vs best rule)</span><span className="font-display text-lg"><span className="text-mint">{ev.elective_wait_weeks.mae.lightgbm.toFixed(2)}</span> vs {Math.min(ev.elective_wait_weeks.mae.persistence, ev.elective_wait_weeks.mae.rolling_4q_mean).toFixed(2)} wks</span></div>
              <div className="flex items-baseline justify-between border-b border-line pb-3"><span className="text-muted">ICU error (AI vs best rule)</span><span className="font-display text-lg"><span className="text-mint">{ev.icu_occupancy_pct.mae.lightgbm.toFixed(2)}</span> vs {Math.min(ev.icu_occupancy_pct.mae.persistence, ev.icu_occupancy_pct.mae.rolling_4q_mean).toFixed(2)} pts</span></div>
              <p className="text-[13px] leading-relaxed text-muted">Every number is tagged <span className="pill tag-obs">Observed</span> <span className="pill tag-ai">AI forecast</span> or <span className="pill tag-ass">Assumed</span>. No look-ahead: features use only what was known at forecast time.</p>
            </div>
          </div>
        </Reveal>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="card flex flex-col items-start justify-between gap-6 p-8 sm:flex-row sm:items-center">
          <div><h3 className="font-display text-2xl font-semibold">See it on a real region.</h3><p className="text-sm text-muted">Pick any of 212 regions, read its forecast, and build a waste plan in under a minute.</p></div>
          <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-xl bg-mint px-5 py-3 font-semibold text-bg">Launch EcoWard <ArrowRight size={18} /></Link>
        </div>
        <Footnote extra="External data: World Bank WDI, WHO health-care waste fact sheet, Rizan et al. 2021, NHS disposal prices, US EPA. See Data & sources. Photos: Unsplash (Unsplash License); the persona is illustrative." />
      </section>
    </main>
  );
}

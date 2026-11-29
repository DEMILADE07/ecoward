"use client";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { ChartTip, Footnote, Reveal } from "@/components/ui";
import { insights } from "@/lib/data";

const F = insights.findings;
const SKY = "#338ced", ORANGE = "#e76624", AQUA = "#00a888", INK = "#e9f3ee", MUTED = "#93a89d";

function Section({ n, kicker, title, children, takeaway }: { n: string; kicker: string; title: string; children: React.ReactNode; takeaway: React.ReactNode }) {
  return (
    <Reveal>
      <section className="grid gap-6 border-t border-line py-14 lg:grid-cols-[320px_1fr]">
        <div>
          <div className="font-display text-5xl font-semibold text-white/10">{n}</div>
          <div className="mt-2 text-xs font-semibold uppercase tracking-[.2em] text-mint">{kicker}</div>
          <h2 className="mt-2 font-display text-2xl font-semibold leading-tight tracking-tight">{title}</h2>
          <div className="mt-4 text-sm leading-relaxed text-muted">{takeaway}</div>
        </div>
        <div className="space-y-5">{children}</div>
      </section>
    </Reveal>
  );
}
function Chart({ title, children, h = 260, note }: { title: string; children: React.ReactElement; h?: number; note?: string }) {
  return (
    <div className="card p-5">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div style={{ height: h }} className="mt-3"><ResponsiveContainer>{children}</ResponsiveContainer></div>
      <Footnote extra={note} />
    </div>
  );
}
const legend = <Legend iconType="plainline" wrapperStyle={{ fontSize: 11, color: MUTED }} />;

export default function Insights() {
  const qd = insights.quarterly;
  const icu = [...insights.icu_change].sort((a: any, b: any) => b.change - a.change); // eslint-disable-line @typescript-eslint/no-explicit-any
  return (
    <main className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
      <div className="py-14">
        <div className="pill tag-obs">Evidence for the board · answers to every question in the brief</div>
        <h1 className="mt-4 max-w-3xl font-display text-4xl font-semibold tracking-tight sm:text-5xl">How 32 health systems absorbed the shock — and who recovered</h1>
        <p className="mt-4 max-w-2xl text-muted">Each number states its measure and cut. Country values average their regions; group values (EU, high-income…) average their countries, so large countries don't dominate.</p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["+10.1 pts", "ICU occupancy, pre-pandemic → acute (71.2% → 81.3%)"],
            [`${F.ed_low_value}%`, `ED 4-hr low in ${F.ed_low_quarter} — during recovery`],
            ["+7.7 wks", "UK elective wait in 2024 vs its 2019 level; EU nearly back"],
            ["12.9% vs 7.8%", "UK vs EU clinical vacancy rate, 2018–2024 average"],
          ].map(([n, t]) => (
            <div key={t} className="card p-4"><div className="font-display text-2xl font-semibold text-mint">{n}</div><div className="mt-1 text-xs text-muted">{t}</div></div>
          ))}
        </div>
      </div>

      <Section n="01" kicker="The pandemic shock" title="ICU filled fast; emergency care broke later"
        takeaway={<>ICU occupancy rose by a median <b className="text-ink">+9.8 pts</b>, from +0.5 (Australia) to +19.9 (Egypt); 27 of 32 countries rose ≥5 pts. ED 4-hour performance bottomed in <b className="text-ink">{F.ed_low_quarter} at {F.ed_low_value}%</b>, 16.5 pts below pre-pandemic. Respiratory illness peaked at {F.resp_peak[1]}% in {F.resp_peak[0]} and was back within its pre-pandemic range by <b className="text-ink">{F.resp_return_quarter}</b>.</>}>
        <Chart title="ED within 4 hours and ICU occupancy, all regions, by quarter (%)" note="Shaded: acute pandemic (red), recovery (amber).">
          <LineChart data={qd} margin={{ right: 12, top: 8 }}>
            <CartesianGrid vertical={false} />
            <ReferenceArea x1="2020 Q2" x2="2021 Q3" fill="#f26b5b" fillOpacity={0.07} />
            <ReferenceArea x1="2021 Q4" x2="2022 Q4" fill="#f2b33d" fillOpacity={0.06} />
            <XAxis dataKey="q" interval={3} stroke="#33443c" tickLine={false} /><YAxis stroke="#33443c" tickLine={false} width={34} domain={[60, 90]} />
            <Tooltip content={<ChartTip unit="%" />} />{legend}
            <Line isAnimationActive={false} dataKey="icu" name="ICU occupancy" stroke={SKY} strokeWidth={2} dot={false} />
            <Line isAnimationActive={false} dataKey="ed" name="ED within 4 hrs" stroke={ORANGE} strokeWidth={2} dot={false} />
          </LineChart>
        </Chart>
        <Chart title="Change in ICU occupancy, pre-pandemic → acute phase, by country (pts)" h={300}>
          <BarChart data={icu} margin={{ bottom: 40 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="country" angle={-55} textAnchor="end" interval={0} tick={{ fontSize: 9.5, fill: MUTED }} stroke="#33443c" height={60} />
            <YAxis stroke="#33443c" tickLine={false} width={30} />
            <Tooltip cursor={{ fill: "rgb(255 255 255 / .04)" }} content={<ChartTip unit=" pts" />} />
            <Bar isAnimationActive={false} dataKey="change" name="ICU change" radius={[4, 4, 0, 0]}>{icu.map((d: any) => <Cell key={d.country} fill={d.country === "United Kingdom" ? "#3ddc97" : SKY} />)}</Bar> {/* eslint-disable-line @typescript-eslint/no-explicit-any */}
          </BarChart>
        </Chart>
      </Section>

      <Section n="02" kicker="The elective backlog" title="Everyone's waits jumped. Not everyone came back."
        takeaway={<>Waits rose from <b className="text-ink">{F.wait_2019} to {F.wait_2021} weeks</b> (2019 → 2021), a median +{F.wait_pct_change_median}%. The shock was uneven: only <b className="text-ink">{F.wait_similar_count}/32</b> countries moved within ±1 week of the median change (+1.2 NZ to +21.6 France). Sweden, Norway, Denmark, Finland and Germany were back at 2019 levels by 2024; the <b className="text-ink">UK is still +7.7 weeks</b> above its 2019 level and above the EU since 2022.</>}>
        <Chart title="Elective wait, UK vs EU average, by year (weeks)">
          <LineChart data={insights.uk_eu_wait} margin={{ right: 12, top: 8 }}>
            <CartesianGrid vertical={false} /><XAxis dataKey="year" stroke="#33443c" tickLine={false} /><YAxis stroke="#33443c" tickLine={false} width={30} />
            <Tooltip content={<ChartTip unit=" wks" />} />{legend}
            <ReferenceLine y={insights.uk_eu_wait[1].uk} stroke={MUTED} strokeDasharray="3 3" label={{ value: "UK 2019 level", fill: MUTED, fontSize: 10, position: "insideBottomRight" }} />
            <Line isAnimationActive={false} dataKey="uk" name="United Kingdom" stroke={SKY} strokeWidth={2.5} dot={{ r: 3 }} />
            <Line isAnimationActive={false} dataKey="eu" name="EU members" stroke={ORANGE} strokeWidth={2} dot={{ r: 3 }} />
          </LineChart>
        </Chart>
        <Chart title="Elective wait after 2021: Nordics & Germany, by quarter (weeks)" note="Five series; identity carried by legend and tooltip.">
          <LineChart data={insights.nordic} margin={{ right: 12, top: 8 }}>
            <CartesianGrid vertical={false} /><XAxis dataKey="q" interval={3} stroke="#33443c" tickLine={false} /><YAxis stroke="#33443c" tickLine={false} width={30} />
            <Tooltip content={<ChartTip unit=" wks" />} />{legend}
            {[["Germany", SKY], ["Sweden", ORANGE], ["Denmark", AQUA], ["Norway", "#d28e05"], ["Finland", "#e24d8b"]].map(([c, col]) => <Line isAnimationActive={false} key={c} dataKey={c} stroke={col} strokeWidth={2} dot={false} />)}
          </LineChart>
        </Chart>
      </Section>

      <Section n="03" kicker="Health spending" title="The UK spends ~14% less per person than the EU — every year"
        takeaway={<>Whole-period average: <b className="text-ink">UK ${F.spend_uk_avg.toLocaleString()} vs EU ${F.spend_eu_avg.toLocaleString()}</b> per person (−13.7%). The gap is stable (−13.4% to −14.0%) every year; both rise ~3–4% a year. Spending alone doesn't explain the UK's slower recovery — workforce does more of the work (next).</>}>
        <Chart title="Health spend per person, UK vs EU average (USD)">
          <BarChart data={insights.uk_eu_spend} margin={{ top: 8 }}>
            <CartesianGrid vertical={false} /><XAxis dataKey="year" stroke="#33443c" tickLine={false} /><YAxis stroke="#33443c" tickLine={false} width={44} />
            <Tooltip cursor={{ fill: "rgb(255 255 255 / .04)" }} content={<ChartTip />} />{legend}
            <Bar isAnimationActive={false} dataKey="uk" name="United Kingdom" fill={SKY} radius={[4, 4, 0, 0]} stroke="#06100c" strokeWidth={2} />
            <Bar isAnimationActive={false} dataKey="eu" name="EU members" fill={ORANGE} radius={[4, 4, 0, 0]} stroke="#06100c" strokeWidth={2} />
          </BarChart>
        </Chart>
      </Section>

      <Section n="04" kicker="The workforce under strain" title="Burnout peaked in 2022 — and travels with vacancies"
        takeaway={<>Burnout rose from 58.1 (2018) to a <b className="text-ink">peak of {F.burnout_by_year["2022"]} in 2022</b>, then eased to {F.burnout_by_year["2024"]}. Across all 1,484 region-years, vacancies rise with burnout (<b className="text-ink">r = {F.vac_burnout_r}</b>; +10 burnout ≈ +2.9 pts vacancy; r = 0.35–0.49 within each year). UK vacancies average <b className="text-ink">12.9% vs EU 7.8%</b>. After 2022 UK burnout fell {Math.abs(F.burnout_change_2022_2024.UK)} pts vs {Math.abs(F.burnout_change_2022_2024.other_HIC)} for other high-income countries — half the recovery. Correlation, not cause.</>}>
        <div className="grid gap-5 lg:grid-cols-2">
          <Chart title="Burnout vs vacancy, every region-year" h={240}>
            <ScatterChart margin={{ top: 8, right: 8 }}>
              <CartesianGrid /><XAxis type="number" dataKey="0" name="Burnout" domain={["auto", "auto"]} stroke="#33443c" tickLine={false} />
              <YAxis type="number" dataKey="1" name="Vacancy %" stroke="#33443c" tickLine={false} width={30} />
              <Scatter isAnimationActive={false} data={insights.vac_burn} fill={SKY} fillOpacity={0.35} shape={(p: any) => <circle cx={p.cx} cy={p.cy} r={2.2} fill={SKY} fillOpacity={0.4} />} /> {/* eslint-disable-line @typescript-eslint/no-explicit-any */}
            </ScatterChart>
          </Chart>
          <Chart title="Vacancy rate, UK vs EU (%)" h={240}>
            <LineChart data={insights.uk_eu_vac} margin={{ right: 12, top: 8 }}>
              <CartesianGrid vertical={false} /><XAxis dataKey="year" stroke="#33443c" tickLine={false} /><YAxis stroke="#33443c" tickLine={false} width={30} />
              <Tooltip content={<ChartTip unit="%" />} />{legend}
              <Line isAnimationActive={false} dataKey="uk" name="United Kingdom" stroke={SKY} strokeWidth={2.5} dot={{ r: 3 }} />
              <Line isAnimationActive={false} dataKey="eu" name="EU members" stroke={ORANGE} strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </Chart>
        </div>
      </Section>

      <Section n="05" kicker="Long-running disease trends" title="Chronic disease climbs everywhere; 'recorded' cancer tells a detection story"
        takeaway={<>Recorded cardiovascular prevalence rose in every WHO region (+0.8 to +1.2 pts, 2018–2024); diabetes rose +0.7–0.8 pts in each. Recorded cancer incidence rose <b className="text-ink">+3.6%</b> in high-income countries but <b className="text-ink">fell 11.3%</b> in low-income ones. Because these are <i>recorded</i>, crude rates, the gap (≈689 vs 69 per 100k) largely reflects diagnostic and registry capacity and older populations — not ten times less cancer.</>}>
        <Chart title="Recorded cancer incidence per 100k: high- vs low-income country average">
          <BarChart data={[2018, 2019, 2020, 2021, 2022, 2023, 2024].map((y) => ({ year: y, hi: F.cancer_hi_lo[y]?.["High income"], lo: F.cancer_hi_lo[y]?.["Low income"] }))} margin={{ top: 8 }}>
            <CartesianGrid vertical={false} /><XAxis dataKey="year" stroke="#33443c" tickLine={false} /><YAxis stroke="#33443c" tickLine={false} width={36} />
            <Tooltip cursor={{ fill: "rgb(255 255 255 / .04)" }} content={<ChartTip />} />{legend}
            <Bar isAnimationActive={false} dataKey="hi" name="High income" fill={SKY} radius={[4, 4, 0, 0]} stroke="#06100c" strokeWidth={2} />
            <Bar isAnimationActive={false} dataKey="lo" name="Low income" fill={ORANGE} radius={[4, 4, 0, 0]} stroke="#06100c" strokeWidth={2} />
          </BarChart>
        </Chart>
      </Section>

      <Section n="06" kicker="Supplies, waste & environment" title="What the data can't show — and how EcoWard fills the gap"
        takeaway={<>The dataset has no inventory, expiry, procurement, energy or waste fields, so we don't infer them. Instead we link what it <i>does</i> measure — beds and length of stay — to WHO waste benchmarks. Stays vary from <b className="text-ink">4.0 days (Egypt) to 17.8 (South Korea)</b> while staying flat through the pandemic; that peer gap, not pandemic recovery, is where avoidable bed-days and their waste sit. Readmissions stay flat (~13.2%), our quality guardrail.</>}>
        <div className="card p-6 text-sm leading-relaxed text-muted">
          <div className="grid gap-4 sm:grid-cols-3">
            {[["Bed-days", "beds × occupancy × 91 days", "Beds from data; occupancy set locally"],
              ["Waste", "bed-days × 0.2–0.5 kg hazardous ÷ 15%", "WHO hazardous benchmarks by income"],
              ["Plan", "prevent → segregate → recycle", "No double counting; guardrail on readmissions"]].map(([t, f, d]) => (
              <div key={t} className="rounded-xl bg-white/[.03] p-4"><div className="font-display text-lg font-semibold text-ink">{t}</div><div className="mt-1 font-mono text-[12px] text-mint">{f}</div><div className="mt-1 text-xs">{d}</div></div>
            ))}
          </div>
          <a href="/dashboard?tab=planner" className="mt-5 inline-block rounded-xl bg-mint px-4 py-2 font-semibold text-bg">Open the waste planner →</a>
        </div>
      </Section>

      <Reveal>
        <div className="card glow p-8">
          <div className="text-xs font-semibold uppercase tracking-[.2em] text-mint">Headline recommendation to the board</div>
          <p className="mt-3 font-display text-2xl font-semibold leading-snug">Fund workforce retention and discharge-pathway reviews in the regions EcoWard flags — then reinvest freed bed-days in the elective backlog while cutting hazardous waste to the WHO 15% benchmark.</p>
          <p className="mt-3 text-sm text-muted">Burnout is the strongest non-wait signal behind backlog forecasts; peer length-of-stay gaps show where capacity and waste can be recovered without new beds. All findings are within the organisers' synthetic scenario.</p>
        </div>
      </Reveal>
    </main>
  );
}

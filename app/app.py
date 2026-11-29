"""EcoWard: More care. Less waste.  Run: .venv/bin/streamlit run app/app.py"""
import json
import sys
from pathlib import Path

import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src" / "scenario"))
from engine import Assumptions, load_factors, run  # noqa: E402

FOOTER = "Synthetic data: organisers' simulated scenario, not real-world performance."
GREEN, AMBER, RED, INK = "#1f7a5a", "#c98a14", "#b8433a", "#24323a"

st.set_page_config(page_title="EcoWard", page_icon="🌿", layout="wide")
st.markdown("""<style>
.block-container{padding-top:1.4rem}
.tag{display:inline-block;padding:1px 8px;border-radius:10px;font-size:11px;font-weight:600;margin-left:6px}
.obs{background:#e3efe9;color:#1f5f47}.pred{background:#e5ecf7;color:#2a4f86}.ass{background:#f7eedc;color:#7a5410}
.foot{color:#7a8790;font-size:12px;margin-top:6px}
div[data-testid="stMetricValue"]{font-size:1.6rem}
</style>""", unsafe_allow_html=True)
TAG = {"obs": '<span class="tag obs">OBSERVED</span>', "pred": '<span class="tag pred">AI FORECAST</span>',
       "ass": '<span class="tag ass">ASSUMED</span>'}


@st.cache_data
def load():
    p = pd.read_csv(ROOT / "data" / "processed" / "panel.csv")
    fc = pd.read_csv(ROOT / "data" / "processed" / "forecasts.csv")
    ev = json.loads((ROOT / "reports" / "model_eval.json").read_text())
    bt = pd.read_csv(ROOT / "data" / "processed" / "backtest.csv")
    contrib = {t: pd.read_csv(ROOT / "data" / "processed" / f"forecast_contribs_{t}.csv")
               for t in ("elective_wait_weeks", "icu_occupancy_pct")}
    wf = pd.read_csv(ROOT / "data" / "raw" / "workforce.csv", encoding="utf-8-sig")
    return p, fc, ev, bt, contrib, wf


panel, fc, ev, bt, contrib, wf = load()
latest = panel[panel.date_id == 28].copy()

# ---- pressure score: AI forecasts + current strain, ranked across regions ----
s = latest.merge(fc[["system_id", "fc_elective_wait_weeks", "fc_icu_occupancy_pct"]], on="system_id")
peer_los = s.groupby("income_group").avg_length_of_stay_days.transform("median")
s["peer_los"] = peer_los
s["los_gap"] = s.avg_length_of_stay_days - peer_los
pct = lambda c, asc=True: s[c].rank(pct=True, ascending=asc)
s["pressure"] = (100 * (0.35 * pct("fc_elective_wait_weeks") + 0.25 * pct("fc_icu_occupancy_pct")
                 + 0.2 * pct("ed_4hr_pct", asc=False) + 0.2 * pct("burnout_index_known"))).round(0)
s["eco_opportunity"] = (100 * s.los_gap.clip(lower=0).rank(pct=True)).round(0)

# ---- sidebar -----------------------------------------------------------------
st.sidebar.markdown("## 🌿 EcoWard\n**More care. Less waste.**")
countries = sorted(s.country_name.unique())
top_region = s[s.los_gap > 0].sort_values("pressure", ascending=False).iloc[0]
default_c = countries.index(top_region.country_name)
country = st.sidebar.selectbox("Country", countries, index=default_c)
regs = s[s.country_name == country].sort_values("pressure", ascending=False)
reg_name = st.sidebar.selectbox("Health-system region", regs.system_name, index=0)
R = s[s.system_name == reg_name].iloc[0]
hist = panel[panel.system_id == R.system_id]
st.sidebar.caption(f"{R.system_code} · {R.area_type} · pop {R.population_thousands:,}k · {R.hospitals_count} hospitals")
st.sidebar.markdown("---")
st.sidebar.caption("Data: latest quarter 2024 Q4 · AI forecast for 2025 Q1\n\n" + FOOTER)

tab1, tab2, tab3, tab4 = st.tabs(["① System overview", "② Region investigation", "③ Intervention planner", "Model evidence"])

# =========================== 1. SYSTEM OVERVIEW ===============================
with tab1:
    st.markdown("### Where is pressure building, and where is there waste to prevent?")
    c = st.columns(4)
    c[0].metric("Regions tracked", "212", "32 countries", delta_color="off")
    c[1].metric("Forecast elective wait, 2025 Q1", f"{s.fc_elective_wait_weeks.mean():.1f} wks",
                f"{s.fc_elective_wait_weeks.mean() - s.elective_wait_weeks.mean():+.2f} vs 2024 Q4", delta_color="inverse")
    c[2].metric("Forecast ICU occupancy, 2025 Q1", f"{s.fc_icu_occupancy_pct.mean():.1f}%",
                f"{s.fc_icu_occupancy_pct.mean() - s.icu_occupancy_pct.mean():+.1f} pts", delta_color="inverse")
    c[3].metric("Regions with LOS above peer median", f"{(s.los_gap > 0).sum()}",
                "bed-days to release", delta_color="off")
    st.markdown(f"Each dot is a region. **Pressure** combines AI forecasts {TAG['pred']} with current ED and staff strain {TAG['obs']}. "
                f"**Waste-prevention opportunity** is how far length of stay sits above income-group peers {TAG['obs']}.",
                unsafe_allow_html=True)
    s["_sel"] = s.system_id.eq(R.system_id).map({True: "Selected", False: "Other"})
    fig = px.scatter(s, x="pressure", y="los_gap", color="income_group", size="population_thousands", size_max=26,
                     hover_name="system_name", hover_data={"country_name": True, "fc_elective_wait_weeks": ":.1f",
                     "fc_icu_occupancy_pct": ":.1f", "avg_length_of_stay_days": ":.1f", "pressure": True, "los_gap": ":.2f"},
                     labels={"pressure": "Capacity pressure score (0-100)", "los_gap": "LOS gap vs peer median (days)",
                             "income_group": "Income group"}, height=470)
    fig.add_hline(y=0, line_dash="dot", line_color="#999")
    fig.add_vline(x=50, line_dash="dot", line_color="#999")
    fig.add_trace(go.Scatter(x=[R.pressure], y=[R.los_gap], mode="markers+text", text=[R.system_code],
                             textposition="top center", marker=dict(size=22, symbol="circle-open", color=INK, line=dict(width=3)),
                             showlegend=False, hoverinfo="skip"))
    for x, y, t in [(97, s.los_gap.max(), "Act now: high pressure + waste to prevent"), (3, s.los_gap.max(), "Prevent waste")]:
        fig.add_annotation(x=x, y=y, text=t, showarrow=False, font=dict(size=11, color="#555"), xanchor="right" if x > 50 else "left")
    fig.update_layout(margin=dict(l=10, r=10, t=10, b=10), legend=dict(orientation="h", y=-0.18))
    st.plotly_chart(fig, width="stretch")
    st.markdown("**Priority list: high pressure *and* longer stays than peers**")
    top = s[(s.los_gap > 0)].sort_values(["pressure"], ascending=False).head(10)
    st.dataframe(top[["system_name", "country_name", "pressure", "fc_elective_wait_weeks", "fc_icu_occupancy_pct",
                      "avg_length_of_stay_days", "peer_los"]].rename(columns={
        "system_name": "Region", "country_name": "Country", "pressure": "Pressure", "fc_elective_wait_weeks": "AI wait fc (wks)",
        "fc_icu_occupancy_pct": "AI ICU fc (%)", "avg_length_of_stay_days": "LOS (d)", "peer_los": "Peer LOS (d)"}).round(1),
        hide_index=True, width="stretch")
    st.markdown(f'<div class="foot">{FOOTER} Pressure score weights: wait forecast 35%, ICU forecast 25%, ED 4-hr 20%, burnout 20% (percentile ranks).</div>', unsafe_allow_html=True)

# =========================== 2. REGION INVESTIGATION ==========================
with tab2:
    st.markdown(f"### {reg_name}: what does the evidence say?")
    c = st.columns(5)
    c[0].metric("Pressure score", f"{R.pressure:.0f}/100")
    c[1].metric("Elective wait → 2025 Q1 (AI)", f"{R.fc_elective_wait_weeks:.1f} wks", f"{R.fc_elective_wait_weeks - R.elective_wait_weeks:+.1f}", delta_color="inverse")
    c[2].metric("ICU occupancy → 2025 Q1 (AI)", f"{R.fc_icu_occupancy_pct:.1f}%", f"{R.fc_icu_occupancy_pct - R.icu_occupancy_pct:+.1f} pts", delta_color="inverse")
    c[3].metric("Length of stay vs peers", f"{R.avg_length_of_stay_days:.1f} d", f"{R.los_gap:+.1f} d vs {R.peer_los:.1f}", delta_color="inverse")
    c[4].metric("30-day readmissions", f"{R.readmission_30d_pct:.1f}%", "care-quality guardrail", delta_color="off")

    left, right = st.columns([3, 2])
    with left:
        metric = st.radio("Trend", ["elective_wait_weeks", "icu_occupancy_pct", "ed_4hr_pct", "avg_length_of_stay_days"],
                          horizontal=True, format_func=lambda m: {"elective_wait_weeks": "Elective wait", "icu_occupancy_pct": "ICU occupancy",
                          "ed_4hr_pct": "ED 4-hr", "avg_length_of_stay_days": "Length of stay"}[m])
        ctry = panel[panel.country_name == country].groupby("year_quarter")[metric].mean()
        fig = go.Figure()
        fig.add_trace(go.Scatter(x=hist.year_quarter, y=hist[metric], name="This region (observed)", line=dict(color=INK, width=3)))
        fig.add_trace(go.Scatter(x=ctry.index, y=ctry.values, name=f"{country} average", line=dict(color="#9aa7ae", dash="dot")))
        fct = {"elective_wait_weeks": "fc_elective_wait_weeks", "icu_occupancy_pct": "fc_icu_occupancy_pct"}.get(metric)
        if fct:
            row = fc[fc.system_id == R.system_id].iloc[0]
            fig.add_trace(go.Scatter(x=["2024 Q4", "2025 Q1"], y=[R[metric], row[fct]], name="AI forecast",
                                     line=dict(color=GREEN, width=3, dash="dash")))
            fig.add_trace(go.Scatter(x=["2025 Q1", "2025 Q1"], y=[row[fct + "_lo"], row[fct + "_hi"]], mode="lines",
                                     line=dict(color=GREEN, width=10), opacity=0.25, name="80% range"))
        for x0, x1, lab in [("2020 Q2", "2021 Q3", "Acute"), ("2021 Q4", "2022 Q4", "Recovery")]:
            fig.add_vrect(x0=x0, x1=x1, fillcolor="#f3e9e7" if lab == "Acute" else "#f4f1e4", opacity=0.6, line_width=0,
                          annotation_text=lab, annotation_position="top left")
        fig.update_layout(height=380, margin=dict(l=10, r=10, t=20, b=10), legend=dict(orientation="h", y=-0.2))
        st.plotly_chart(fig, width="stretch")
    with right:
        tgt = st.selectbox("Why does the AI expect this?", ["elective_wait_weeks", "icu_occupancy_pct"],
                           format_func=lambda t: "Elective wait forecast" if t == "elective_wait_weeks" else "ICU forecast")
        cr = contrib[tgt][contrib[tgt].system_id == R.system_id].drop(columns=["system_id", "baseline_change"]).T.iloc[:, 0]
        cr = cr.reindex(cr.abs().sort_values(ascending=False).index).head(7)[::-1]
        fig = go.Figure(go.Bar(x=cr.values, y=cr.index, orientation="h",
                               marker_color=[RED if v > 0 else GREEN for v in cr.values]))
        fig.update_layout(height=330, margin=dict(l=10, r=10, t=10, b=10),
                          xaxis_title="Push on forecast change (" + ("weeks" if tgt == "elective_wait_weeks" else "pts") + ")")
        st.plotly_chart(fig, width="stretch")
        st.caption("TreeSHAP contributions: what the model relied on, not proven causes. Red pushes the forecast up.")
    w = wf[wf.system_id == R.system_id].set_index("survey_year")
    st.markdown(f"**Workforce (annual survey)** {TAG['obs']}: burnout {w.burnout_index.iloc[-1]:.1f} "
                f"(peak {w.burnout_index.max():.1f} in {w.burnout_index.idxmax()}), vacancies {w.vacancy_rate_pct.iloc[-1]:.1f}%, "
                f"{w.nurses_per_1000.iloc[-1]:.1f} nurses per 1,000.", unsafe_allow_html=True)
    st.markdown(f'<div class="foot">{FOOTER}</div>', unsafe_allow_html=True)

# =========================== 3. INTERVENTION PLANNER ==========================
with tab3:
    st.markdown(f"### Plan: more care, less waste in {reg_name}")
    st.markdown(f"Quarterly scenario. Beds and length of stay come from the data {TAG['obs']}; everything you set below is {TAG['ass']}. "
                "Outputs are conditional calculations, not predictions of what an intervention will achieve.", unsafe_allow_html=True)
    f = load_factors()
    a, b = st.columns([1, 2])
    with a:
        st.markdown("**A · Prevent: shorter avoidable stays**")
        red = st.slider("Reduce average LOS by (days)", 0.0, 2.0, min(0.5, max(R.los_gap, 0.1)), 0.1,
                        help="Capped at the income-group peer median LOS")
        occ = st.slider("General bed occupancy (assumed)", 0.5, 0.95, 0.75, 0.01)
        dds = st.slider("Share of waste that scales with bed-days", 0.2, 1.0, 0.6, 0.05)
        st.markdown("**B · Segregate & recycle**")
        cur = st.slider("Current share of waste sent as hazardous", 0.15, 0.6, 0.30, 0.01,
                        help="WHO: only ~15% of healthcare waste is truly hazardous; poor segregation inflates this")
        cap = st.slider("Recycling capture rate", 0.0, 1.0, 0.5, 0.05)
        use = st.radio("Released capacity is…", ["Used to treat the elective backlog", "Not reused (absolute saving)"])
    A = Assumptions(general_occupancy=occ, los_reduction_days=red, day_driven_share=dds,
                    current_hazardous_share=cur, recycle_capture_rate=cap,
                    reuse_capacity=use.startswith("Used"))
    res = run(R.beds_est, R.avg_length_of_stay_days, R.income_group, R.peer_los, A, f)
    if R.los_gap <= 0:
        a.info(f"LOS ({R.avg_length_of_stay_days:.1f} d) is already at or below the peer median ({R.peer_los:.1f} d): "
               "the stay-reduction lever is not indicated here, so focus on segregation and recycling.")
    with b:
        pv, sr, em = res["prevent"], res["segregate_recycle"], res["emissions"]
        k = st.columns(3)
        k[0].metric("Bed-days released / qtr", f"{pv['bed_days_released']:,.0f}")
        if use.startswith("Used"):
            k[1].metric("Extra patients treated / qtr", f"{pv['extra_patients_if_reused']:,.0f}")
            k[2].metric("Waste per patient", f"{pv['waste_kg_per_patient_if_reused']:.1f} kg",
                        f"{pv['waste_kg_per_patient_if_reused'] - res['baseline']['waste_kg_per_patient']:+.1f} kg", delta_color="inverse")
        else:
            k[1].metric("Waste avoided / qtr", f"{pv['waste_avoided_kg'] / 1000:,.1f} t")
            k[2].metric("Waste per patient", f"{res['baseline']['waste_kg_per_patient']:.1f} kg", "unchanged per stay", delta_color="off")
        k = st.columns(3)
        k[0].metric("Moved out of hazardous stream", f"{sr['moved_out_of_hazardous_kg'] / 1000:,.1f} t")
        k[1].metric("Recycled instead of disposed", f"{sr['recycled_kg'] / 1000:,.1f} t")
        k[2].metric("CO₂e avoided (placeholder factors)", f"{em['co2e_saved_kg'] / 1000:,.1f} t")
        sb, sa = res["streams_t"]["before"], res["streams_t"]["after"]
        fig = go.Figure()
        for name, vals, col in [("Hazardous (incinerated)", [sb["hazardous"], sa["hazardous"]], RED),
                                ("General (landfill)", [sb["general"], sa["general"]], "#8c9aa3"),
                                ("Recycled", [sb["recycled"], sa["recycled"]], GREEN)]:
            fig.add_trace(go.Bar(name=name, x=["Today", "With EcoWard plan"], y=vals, marker_color=col))
        fig.update_layout(barmode="stack", height=300, yaxis_title="tonnes / quarter", margin=dict(l=10, r=10, t=10, b=10),
                          legend=dict(orientation="h", y=-0.25))
        st.plotly_chart(fig, width="stretch")
    with st.expander("Assumptions & sources used in this scenario"):
        st.dataframe(f, hide_index=True, width="stretch")
        st.caption("Rows marked PLACEHOLDER are being sourced. Recycling applies only to waste left after prevention (no double counting). "
                   "Shorter stays are only a gain if readmissions do not rise; monitor the 30-day readmission rate alongside.")
    brief = f"""EcoWard action brief: {reg_name} ({country}), 2025 Q1 planning
WHAT THE DATA SHOW (observed, 2024 Q4): elective wait {R.elective_wait_weeks:.1f} wks; ICU occupancy {R.icu_occupancy_pct:.1f}%; ED 4-hr {R.ed_4hr_pct:.1f}%; LOS {R.avg_length_of_stay_days:.1f} d vs peer median {R.peer_los:.1f} d; 30-day readmissions {R.readmission_30d_pct:.1f}%.
WHAT THE AI PREDICTS (2025 Q1): elective wait {R.fc_elective_wait_weeks:.1f} wks; ICU occupancy {R.fc_icu_occupancy_pct:.1f}%. Pressure score {R.pressure:.0f}/100.
WHAT THE SCENARIO ASSUMES: LOS -{red:.1f} d; general occupancy {occ:.0%}; hazardous share {cur:.0%} -> 15%; recycling capture {cap:.0%}.
CONDITIONAL RESULT (per quarter): {pv['bed_days_released']:,.0f} bed-days released; {pv['extra_patients_if_reused']:,.0f} extra patients if reused; {sr['moved_out_of_hazardous_kg']/1000:,.1f} t out of hazardous stream; {sr['recycled_kg']/1000:,.1f} t recycled.
NEEDS LOCAL VALIDATION: actual admissions and bed occupancy, waste audit (composition and segregation), local treatment emission and cost factors, clinical review of LOS drivers.
{FOOTER}"""
    st.download_button("⬇ Export action brief", brief, file_name=f"EcoWard_{R.system_code}_brief.txt")
    st.markdown(f'<div class="foot">{FOOTER}</div>', unsafe_allow_html=True)

# =========================== MODEL EVIDENCE ===================================
with tab4:
    st.markdown("### Does the AI beat simple rules? Tested on quarters it never saw (2023 Q1 to 2024 Q4)")
    rows = []
    for t, d in ev["targets"].items():
        for m, v in d["mae"].items():
            rows.append({"Target": "Elective wait (weeks)" if t == "elective_wait_weeks" else "ICU occupancy (pts)",
                         "Method": {"persistence": "Next = this quarter", "rolling_4q_mean": "4-quarter average", "lightgbm": "EcoWard AI (LightGBM)"}[m],
                         "Mean absolute error": v})
    df = pd.DataFrame(rows)
    fig = px.bar(df, x="Mean absolute error", y="Method", color="Method", facet_col="Target", orientation="h",
                 color_discrete_map={"EcoWard AI (LightGBM)": GREEN, "Next = this quarter": "#9aa7ae", "4-quarter average": "#c3ccd1"}, height=300)
    fig.update_xaxes(matches=None)
    fig.update_layout(showlegend=False, margin=dict(l=10, r=10, t=30, b=10))
    st.plotly_chart(fig, width="stretch")
    w, i = ev["targets"]["elective_wait_weeks"], ev["targets"]["icu_occupancy_pct"]
    st.markdown(f"- **Elective waits:** AI error {w['mae']['lightgbm']:.2f} wks, **{w['lightgbm_vs_best_baseline_pct']}% better** than the best simple rule. "
                f"80% of forecasts fall within {w['interval_80'][0]:+.1f} to {w['interval_80'][1]:+.1f} wks.\n"
                f"- **ICU occupancy:** AI error {i['mae']['lightgbm']:.2f} pts, {i['lightgbm_vs_best_baseline_pct']}% better than the best rule. "
                "Quarter-to-quarter ICU noise is about ±3 pts in this data, so the model is near what the data allows; we report that openly.\n"
                "- No look-ahead: features only use information available at the forecast date; staff-survey results are used from the quarter after fieldwork; pandemic phase labels are not used.")
    sel = st.selectbox("Back-test a region", s.sort_values("system_name").system_name, index=int((s.sort_values("system_name").system_name == reg_name).values.argmax()))
    sid = s[s.system_name == sel].system_id.iloc[0]
    b2 = bt[(bt.system_id == sid) & (bt.target == "elective_wait_weeks")]
    fig = go.Figure([go.Scatter(x=b2.target_date_id, y=b2.actual, name="Actual", line=dict(color=INK, width=3)),
                     go.Scatter(x=b2.target_date_id, y=b2.forecast, name="AI forecast (1 quarter ahead)", line=dict(color=GREEN, dash="dash"))])
    qlab = dict(zip(panel.date_id, panel.year_quarter))
    fig.update_xaxes(tickvals=list(b2.target_date_id), ticktext=[qlab[q] for q in b2.target_date_id])
    fig.update_layout(height=300, yaxis_title="Elective wait (weeks)", margin=dict(l=10, r=10, t=10, b=10), legend=dict(orientation="h", y=-0.3))
    st.plotly_chart(fig, width="stretch")
    st.markdown(f'<div class="foot">{FOOTER}</div>', unsafe_allow_html=True)

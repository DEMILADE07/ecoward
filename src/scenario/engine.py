"""EcoWard scenario engine: capacity -> resource use -> waste, with explicit assumptions.

Accounting (per region, per quarter, 91 days):
  occupied_bed_days   = beds_est * general_occupancy * 91          [beds_est from data; occupancy ASSUMED]
  admissions          = occupied_bed_days / LOS                    [LOS from data]
  waste_total_kg      = occupied_bed_days * hazardous_kg_per_bed_day / hazardous_share_ideal
                        (WHO: ~15% of a well-segregated stream is hazardous)

Lever A - Prevent (LOS toward peers): new_LOS = LOS - reduction_days (floored at the peer target)
  bed_days_released   = admissions * (LOS - new_LOS)
  Two ways to use the released capacity (shown side by side, never summed):
    1. Absolute saving: capacity not reused -> waste avoided = released * kg/bed-day * day_driven_share
    2. Backlog use: reused for extra patients -> extra_admissions = released / new_LOS;
       total waste ~ unchanged, waste per patient falls.

Lever B - Segregate & recycle (applied to the waste remaining after Lever A, no double counting)
  Mis-segregation: current hazardous share (ASSUMED, e.g. 30%) vs ideal 15%. Waste moved out of
  the hazardous stream = (current_share - target_share) * remaining_waste.
  Recycled = recyclable_share_of_general * general_waste * capture_rate.

Emissions and cost: hazardous -> high-temperature incineration, general -> energy from waste,
recycled -> recycling (Rizan et al. 2021 CO2e factors; NHS disposal prices).

Every output carries a tag: OBSERVED (dataset), ASSUMED (user), SOURCED (external), DERIVED.
"""
from dataclasses import dataclass, asdict
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
DAYS = 91


def load_factors() -> pd.DataFrame:
    return pd.read_csv(ROOT / "data" / "external" / "waste_factors.csv")


def factor(f: pd.DataFrame, name: str, income_group: str = "All") -> float:
    rows = f[(f.factor == name) & (f.income_group.isin([income_group, "All"]))]
    return float(rows.sort_values("income_group", key=lambda s: s.eq("All")).iloc[0].value)


@dataclass
class Assumptions:
    general_occupancy: float = 0.75
    los_reduction_days: float = 0.5
    day_driven_share: float = 0.6          # share of waste that scales with bed-days (vs per admission)
    current_hazardous_share: float = 0.30  # typical mis-segregation; ASSUMED
    target_hazardous_share: float = 0.15   # WHO ideal
    recycle_capture_rate: float = 0.5      # share of recyclable general waste actually captured
    recyclable_share_of_general: float | None = None   # None -> factor table
    hazardous_kg_per_bed_day: float | None = None      # None -> factor table by income group
    co2_incinerated: float | None = None
    co2_general: float | None = None
    co2_recycled: float | None = None
    reuse_capacity: bool = False           # True: freed beds treat backlog patients (total waste ~unchanged)


def run(beds_est: float, los: float, income_group: str, peer_los: float, a: Assumptions,
        factors: pd.DataFrame | None = None) -> dict:
    f = load_factors() if factors is None else factors
    hz = a.hazardous_kg_per_bed_day or factor(f, "hazardous_kg_per_bed_day", income_group)
    rec_share = a.recyclable_share_of_general or factor(f, "recyclable_share_of_general")
    c_inc = a.co2_incinerated or factor(f, "co2e_kg_per_kg_incinerated")
    c_gen = a.co2_general or factor(f, "co2e_kg_per_kg_general")
    c_rec = a.co2_recycled or factor(f, "co2e_kg_per_kg_recycled")
    ideal = factor(f, "hazardous_share_ideal")

    bed_days = beds_est * a.general_occupancy * DAYS
    admissions = bed_days / los
    kg_per_bed_day = hz / ideal
    waste0 = bed_days * kg_per_bed_day

    # Lever A: prevention
    new_los = max(los - a.los_reduction_days, min(los, peer_los))
    released = admissions * (los - new_los)
    avoided = released * kg_per_bed_day * a.day_driven_share
    extra_patients = released / new_los if new_los > 0 else 0.0
    waste_after_a = waste0 if a.reuse_capacity else waste0 - avoided
    per_patient_before = waste0 / admissions
    per_patient_reuse = waste0 / (admissions + extra_patients) if admissions else 0.0

    # Lever B: segregation and recycling on remaining waste
    haz_before = waste_after_a * a.current_hazardous_share
    haz_after = waste_after_a * a.target_hazardous_share
    moved_from_hazardous = max(haz_before - haz_after, 0.0)
    general_after = waste_after_a - haz_after
    recycled = general_after * rec_share * a.recycle_capture_rate

    def co2(haz, gen, rec):
        return haz * c_inc + gen * c_gen + rec * c_rec

    usd = factor(f, "usd_per_gbp") / 1000  # per kg
    p_inc, p_gen, p_rec = (factor(f, k) * usd for k in
                           ("cost_gbp_per_t_incinerated", "cost_gbp_per_t_general", "cost_gbp_per_t_recycled"))

    def cost(haz, gen, rec):
        return haz * p_inc + gen * p_gen + rec * p_rec

    co2_before = co2(waste0 * a.current_hazardous_share, waste0 * (1 - a.current_hazardous_share), 0)
    co2_after = co2(haz_after, general_after - recycled, recycled)
    cost_before = cost(waste0 * a.current_hazardous_share, waste0 * (1 - a.current_hazardous_share), 0)
    cost_after = cost(haz_after, general_after - recycled, recycled)

    return {
        "inputs": asdict(a) | {"beds_est": beds_est, "los": los, "peer_los": peer_los,
                               "income_group": income_group, "hazardous_kg_per_bed_day_used": hz,
                               "recyclable_share_used": rec_share},
        "baseline": {"occupied_bed_days": bed_days, "admissions": admissions, "waste_kg": waste0,
                     "waste_kg_per_patient": per_patient_before},
        "prevent": {"new_los": new_los, "bed_days_released": released, "waste_avoided_kg": avoided,
                    "extra_patients_if_reused": extra_patients,
                    "waste_kg_per_patient_if_reused": per_patient_reuse},
        "segregate_recycle": {"moved_out_of_hazardous_kg": moved_from_hazardous, "recycled_kg": recycled},
        "streams_t": {"before": {"hazardous": waste0 * a.current_hazardous_share / 1000,
                                 "general": waste0 * (1 - a.current_hazardous_share) / 1000, "recycled": 0.0},
                      "after": {"hazardous": haz_after / 1000, "general": (general_after - recycled) / 1000,
                                "recycled": recycled / 1000}},
        "emissions": {"co2e_before_kg": co2_before, "co2e_after_kg": co2_after,
                      "co2e_saved_kg": co2_before - co2_after},
        "cost_usd": {"before": cost_before, "after": cost_after, "saved": cost_before - cost_after},
    }


if __name__ == "__main__":
    # illustrative check: 1,000 beds, LOS 8 days, peer LOS 6.5, high income
    import json
    print(json.dumps(run(1000, 8.0, "High income", 6.5, Assumptions()), indent=1, default=float))

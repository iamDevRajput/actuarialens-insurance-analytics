from __future__ import annotations

import csv
import io
import math
import random
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Tuple


RAW_COLUMNS: List[str] = [
    "insured_id",
    "year",
    "policy_type",
    "policy_status",
    "business_type",
    "payment_frequency",
    "bonus_score",
    "driver_age",
    "vehicle_age",
    "age_driving_licence",
    "fuel_type",
    "vehicle_value",
    "seats",
    "power_to_weight_ratio",
    "vehicle_brand",
    "municipality_type",
    "circulation_area",
    "total_premium",
    "liability_premium",
    "property_damage_premium",
    "theft_premium",
    "fire_premium",
    "glass_premium",
    "legal_protection_premium",
    "occupants_premium",
    "total_claims",
    "liability_claims",
    "property_claims",
    "theft_claims",
    "fire_claims",
    "glass_claims",
    "total_incurred",
    "liability_incurred",
    "property_incurred",
    "theft_incurred",
    "fire_incurred",
    "glass_incurred",
    "total_exposure",
    "liability_exposure",
]


@dataclass(frozen=True)
class PolicyProfile:
    weight: float
    base_prem_per_exp: float
    base_freq: float
    base_sev: float


POLICY_PROFILES: Dict[str, PolicyProfile] = {
    "CC": PolicyProfile(weight=0.569, base_prem_per_exp=336.0, base_freq=0.205, base_sev=1015.0),
    "COMP_E": PolicyProfile(weight=0.272, base_prem_per_exp=535.0, base_freq=0.390, base_sev=1005.0),
    "TPG": PolicyProfile(weight=0.094, base_prem_per_exp=310.0, base_freq=0.195, base_sev=1140.0),
    "COMP_N": PolicyProfile(weight=0.048, base_prem_per_exp=835.0, base_freq=1.060, base_sev=730.0),
    "TP": PolicyProfile(weight=0.017, base_prem_per_exp=262.0, base_freq=0.145, base_sev=1115.0),
}

YEAR_WEIGHTS: Dict[int, float] = {
    2022: 0.190,
    2023: 0.335,
    2024: 0.475,
}

BRANDS = ["Volkswagen", "Toyota", "Ford", "Renault", "Peugeot", "BMW", "Audi", "Hyundai", "Kia", "Nissan"]
FUELS = ["PETROL", "DIESEL", "HYBRID", "ELECTRIC"]
PAYMENT_FREQS = ["ANNUAL", "SEMI_ANNUAL", "MONTHLY"]
MUNICIPALITIES = ["URBAN", "SUBURBAN", "RURAL"]
CIRCULATION_AREAS = ["ZONE_A", "ZONE_B", "ZONE_C", "ZONE_D"]


def _poisson(rng: random.Random, lam: float) -> int:
    """Sample from Poisson(lam) using Knuth algorithm (exact for small/medium lambda)."""
    if lam <= 0:
        return 0
    l_bound = math.exp(-lam)
    k = 0
    p = 1.0
    while p > l_bound:
        k += 1
        p *= rng.random()
    return k - 1


def _sample_gamma_severity(rng: random.Random, mean_sev: float) -> float:
    """Sample claim cost using right-skewed Gamma distribution."""
    shape = 2.4
    scale = mean_sev / shape
    return max(75.0, rng.gammavariate(shape, scale))


def generate_portfolio_csv(output_path: Path, row_count: int = 60000, seed: int = 20260421) -> Path:
    """
    Generate a deterministic, realistic raw motor insurance portfolio CSV (2022-2024).

    Includes controlled raw-layer anomalies ('NA' strings, whitespace, scientific-notation
    residuals, and a small number of duplicate insured/year keys) so the SQL staging
    pipeline executes authentic cleaning and reconciliation.
    """
    rng = random.Random(seed)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    years = list(YEAR_WEIGHTS.keys())
    year_probs = list(YEAR_WEIGHTS.values())
    policy_types = list(POLICY_PROFILES.keys())
    policy_probs = [POLICY_PROFILES[p].weight for p in policy_types]

    # Track insured_id/year pairs to avoid unintentional collisions and inject 25 intentional dupes
    next_insured_id = 10001
    sample_dupe_rows: List[List[str]] = []

    with output_path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh, delimiter=";", quoting=csv.QUOTE_MINIMAL)
        writer.writerow(RAW_COLUMNS)

        for idx in range(row_count):
            insured_id = next_insured_id
            next_insured_id += 1
            year = rng.choices(years, weights=year_probs, k=1)[0]
            policy_type = rng.choices(policy_types, weights=policy_probs, k=1)[0]
            profile = POLICY_PROFILES[policy_type]

            # Business type mix shifts strongly toward P (renewal/portfolio) by 2024
            p_prob = {2022: 0.04, 2023: 0.28, 2024: 0.43}[year]
            business_type = "P" if rng.random() < p_prob else "NB"
            policy_status = "ACTIVE" if rng.random() < 0.91 else "LAPSED"

            driver_age = int(min(84, max(19, rng.gauss(43, 12))))
            max_licence = max(1, driver_age - 18)
            age_driving_licence = int(min(max_licence, max(1, rng.gauss(max_licence * 0.65, 6))))

            # COMP_N skews older vehicles (11-15 and 16+ years)
            if policy_type == "COMP_N":
                vehicle_age = rng.choices(
                    [rng.randint(0, 2), rng.randint(3, 5), rng.randint(6, 10), rng.randint(11, 15), rng.randint(16, 23)],
                    weights=[0.004, 0.026, 0.10, 0.15, 0.72],
                    k=1,
                )[0]
            else:
                vehicle_age = int(min(22, max(0, rng.gauss(7.5, 4.5))))

            exposure = round(min(1.0, max(0.12, rng.betavariate(4.2, 1.4))), 6)

            # Year-over-year rate softening + inflation drift
            rate_factor = {2022: 1.05, 2023: 1.02, 2024: 0.99}[year]
            biz_rate_factor = 1.02 if business_type == "P" else 0.99
            prem_noise = rng.uniform(0.88, 1.14)
            total_premium = round(profile.base_prem_per_exp * rate_factor * biz_rate_factor * exposure * prem_noise, 4)

            # Frequency & severity modifiers capturing real underwriting deterioration
            freq_mult = {2022: 0.96, 2023: 0.98, 2024: 1.02}[year]
            sev_mult = {2022: 0.97, 2023: 0.99, 2024: 1.01}[year]

            if policy_type == "COMP_N":
                freq_mult *= {2022: 0.78, 2023: 0.96, 2024: 1.06}[year]
                if business_type == "P":
                    freq_mult *= 1.06
                if 11 <= vehicle_age <= 15:
                    freq_mult *= 1.18
                elif vehicle_age >= 16:
                    freq_mult *= 0.96
                elif vehicle_age <= 2:
                    freq_mult *= 1.35
            elif policy_type == "COMP_E":
                freq_mult *= {2022: 0.88, 2023: 0.95, 2024: 1.03}[year]
                if business_type == "NB":
                    sev_mult *= 1.03
            elif policy_type == "TPG":
                freq_mult *= {2022: 0.84, 2023: 0.93, 2024: 1.02}[year]
            elif policy_type == "CC":
                freq_mult *= {2022: 0.97, 2023: 0.98, 2024: 1.02}[year]
            elif policy_type == "TP":
                freq_mult *= {2022: 0.95, 2023: 0.97, 2024: 0.98}[year]

            if driver_age < 25:
                freq_mult *= 1.12
            elif 25 <= driver_age <= 34:
                freq_mult *= 1.04

            expected_claims = profile.base_freq * freq_mult * exposure
            total_claims = _poisson(rng, expected_claims)

            if total_claims > 0:
                claim_costs = [_sample_gamma_severity(rng, profile.base_sev * sev_mult) for _ in range(total_claims)]
                total_incurred = round(sum(claim_costs), 4)
            else:
                total_incurred = 0.0

            # Split premiums & claims across coverages coherently
            liab_prem = round(total_premium * 0.44, 4)
            prop_prem = round(total_premium * 0.28, 4)
            theft_prem = round(total_premium * 0.10, 4)
            fire_prem = round(total_premium * 0.05, 4)
            glass_prem = round(total_premium * 0.07, 4)
            legal_prem = round(total_premium * 0.03, 4)
            occ_prem = round(total_premium - (liab_prem + prop_prem + theft_prem + fire_prem + glass_prem + legal_prem), 4)

            liab_claims = int(round(total_claims * 0.45)) if total_claims else 0
            prop_claims = int(round(total_claims * 0.35)) if total_claims else 0
            glass_claims = max(0, total_claims - liab_claims - prop_claims)
            theft_claims = 0
            fire_claims = 0

            liab_inc = round(total_incurred * 0.52, 4)
            prop_inc = round(total_incurred * 0.34, 4)
            glass_inc = round(max(0.0, total_incurred - liab_inc - prop_inc), 4)

            vehicle_value_num = round(max(1200.0, 29000.0 * math.exp(-0.085 * vehicle_age) * rng.uniform(0.8, 1.25)), 2)
            seats = rng.choices([4, 5, 7], weights=[0.1, 0.82, 0.08], k=1)[0]
            pwr_ratio = round(rng.uniform(45.0, 145.0), 2)
            bonus_score = rng.randint(1, 20)

            # Controlled raw anomalies to test Data Quality Audit & Staging Cleaning
            second_va_idx = min(4210, max(200, row_count - 150))
            second_lic_idx = min(5890, max(400, row_count - 100))
            vehicle_age_str = "NA" if idx in (105, second_va_idx) else str(vehicle_age)
            licence_age_str = "NA" if idx in (312, second_lic_idx) else str(age_driving_licence)
            vehicle_value_str = "NA" if rng.random() < 0.0015 else str(vehicle_value_num)
            incurred_str = "6.53699316899292e-14" if idx == 777 else str(total_incurred)
            policy_type_str = f" {policy_type} " if idx % 1500 == 0 else policy_type

            row = [
                str(insured_id),
                str(year),
                policy_type_str,
                policy_status,
                business_type,
                rng.choice(PAYMENT_FREQS),
                str(bonus_score),
                str(driver_age),
                vehicle_age_str,
                licence_age_str,
                rng.choice(FUELS),
                vehicle_value_str,
                str(seats),
                str(pwr_ratio),
                rng.choice(BRANDS),
                rng.choice(MUNICIPALITIES),
                rng.choice(CIRCULATION_AREAS),
                str(total_premium),
                str(liab_prem),
                str(prop_prem),
                str(theft_prem),
                str(fire_prem),
                str(glass_prem),
                str(legal_prem),
                str(occ_prem),
                str(total_claims),
                str(liab_claims),
                str(prop_claims),
                str(theft_claims),
                str(fire_claims),
                str(glass_claims),
                incurred_str,
                str(liab_inc),
                str(prop_inc),
                "0.0",
                "0.0",
                str(glass_inc),
                str(exposure),
                str(exposure),
            ]
            writer.writerow(row)

            # Inject 20 intentional duplicate (insured_id, year) rows
            if len(sample_dupe_rows) < 20 and idx % 2500 == 50:
                sample_dupe_rows.append(row)

        for dupe in sample_dupe_rows:
            writer.writerow(dupe)

    return output_path


def validate_csv_headers(content: bytes) -> Tuple[bool, List[str], str]:
    """Validate uploaded CSV delimiter and required actuarial columns."""
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        return False, [], "Uploaded file must be UTF-8 encoded CSV."

    lines = [line for line in text.splitlines() if line.strip()]
    if len(lines) < 2:
        return False, [], "CSV must include a header row and at least one policy record."

    header_line = lines[0]
    delimiter = ";" if ";" in header_line else ","
    reader = csv.reader(io.StringIO(header_line), delimiter=delimiter)
    headers = [h.strip() for h in next(reader, [])]

    required = {
        "insured_id",
        "year",
        "policy_type",
        "business_type",
        "total_premium",
        "total_claims",
        "total_incurred",
        "total_exposure",
    }
    missing = sorted(required - set(headers))
    if missing:
        return False, headers, f"Missing required columns: {', '.join(missing)}"

    return True, headers, delimiter

from __future__ import annotations

import csv
import io
import math
from typing import Any, Dict, List, Optional, Tuple

from app.db.warehouse import InsuranceWarehouse, warehouse
from app.schemas.portfolio import (
    BusinessTypeBreakdown,
    CredibilityTier,
    ManagementAction,
    OverviewResponse,
    PolicyTypeSummary,
    PortfolioKPIs,
    RiskMatrixResponse,
    SegmentRow,
    SegmentsResponse,
    VehicleAgeBreakdown,
    YearlyPerformance,
    HeatmapCell,
    DriverAgeMetric,
)


# Classical limited-fluctuation credibility benchmark:
# 1,082 claims gives p=0.90 within +/-5% for Poisson frequency;
# using exposure/claim count hybrid for smooth UX signal.
FULL_CREDIBILITY_CLAIMS = 300
PARTIAL_CREDIBILITY_CLAIMS = 35


def compute_credibility(policy_records: int, total_claims: int) -> Tuple[float, CredibilityTier]:
    """
    Compute classical actuarial credibility weight Z in [0, 1] and tier.

    Uses sqrt(claims / N_full) capped at 1.0, requiring at least 30 policy records
    to avoid over-interpreting micro-segments (e.g., <20 policies with extreme LR).
    """
    if policy_records < 30 or total_claims < PARTIAL_CREDIBILITY_CLAIMS:
        score = round(min(0.49, math.sqrt(max(total_claims, 0) / FULL_CREDIBILITY_CLAIMS)), 3)
        return score, "Low Credibility"

    z = min(1.0, math.sqrt(total_claims / FULL_CREDIBILITY_CLAIMS))
    tier: CredibilityTier = "Full Credibility" if z >= 0.85 else "Partial Credibility"
    return round(z, 3), tier


def classify_management_action(
    loss_ratio_pct: float,
    exposure_share_pct: float,
    credibility_tier: CredibilityTier,
) -> Tuple[ManagementAction, str]:
    """
    Translate actuarial performance and materiality into an underwriting action.

    Thresholds:
    - Review: Loss Ratio >= 78% (or >= 75% with >15% exposure share), unless Low Credibility
    - Monitor: Loss Ratio between 70% and 78%, or Low Credibility segment with elevated LR
    - Grow: Loss Ratio < 65% and credible volume
    - Maintain: Profitable core segments between 65% and 70% (or small stable segments)
    """
    if credibility_tier == "Low Credibility" and loss_ratio_pct >= 75.0:
        return (
            "Monitor",
            f"Elevated loss ratio ({loss_ratio_pct:.1f}%) on limited sample size; gather more exposure before repricing.",
        )

    if loss_ratio_pct >= 100.0:
        return (
            "Review",
            f"Unprofitable ({loss_ratio_pct:.1f}% LR): claims exceed earned premium prior to expenses. Immediate rate & underwriting review required.",
        )
    if loss_ratio_pct >= 78.0 or (loss_ratio_pct >= 75.0 and exposure_share_pct >= 15.0):
        return (
            "Review",
            f"Elevated loss ratio ({loss_ratio_pct:.1f}%) across {exposure_share_pct:.1f}% exposure share; tighten underwriting & pricing.",
        )
    if loss_ratio_pct >= 70.0:
        return (
            "Monitor",
            f"Loss ratio ({loss_ratio_pct:.1f}%) approaching target ceiling; monitor frequency and severity trends closely.",
        )
    if loss_ratio_pct < 65.0 and credibility_tier != "Low Credibility":
        return (
            "Grow",
            f"Strong underwriting margin ({loss_ratio_pct:.1f}% LR) with credible volume; candidate for selective expansion.",
        )
    return (
        "Maintain",
        f"Healthy underwriting performance ({loss_ratio_pct:.1f}% LR) across {exposure_share_pct:.1f}% exposure share.",
    )


def _safe_div(num: float, den: float, scale: float = 1.0) -> float:
    if not den:
        return 0.0
    return (num / den) * scale


def get_overview(
    db: InsuranceWarehouse = warehouse,
    year: Optional[int] = None,
    policy_type: Optional[str] = None,
    business_type: Optional[str] = None,
) -> OverviewResponse:
    """Compute portfolio KPIs, yearly trend, and dimensional breakdowns."""
    db.initialize_if_needed()

    # Global metadata for filter dropdowns
    meta = db.query_dicts(
        """
        SELECT
            LIST(DISTINCT year ORDER BY year) AS years,
            LIST(DISTINCT policy_type ORDER BY policy_type) AS policy_types,
            LIST(DISTINCT business_type ORDER BY business_type) AS business_types
        FROM staging.motor_insurance_portfolio
        """
    )[0]

    where_clauses: List[str] = []
    params: List[Any] = []
    if policy_type and policy_type != "ALL":
        where_clauses.append("policy_type = ?")
        params.append(policy_type)
    if business_type and business_type != "ALL":
        where_clauses.append("business_type = ?")
        params.append(business_type)

    trend_where = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

    yearly_rows = db.query_dicts(
        f"""
        SELECT
            year,
            COUNT(*) AS policy_records,
            COUNT(DISTINCT insured_id) AS distinct_insureds,
            CAST(SUM(total_exposure) AS DOUBLE) AS total_exposure,
            CAST(SUM(total_premium) AS DOUBLE) AS total_premium,
            CAST(SUM(total_claims) AS BIGINT) AS total_claims,
            CAST(SUM(total_incurred) AS DOUBLE) AS total_incurred
        FROM staging.motor_insurance_portfolio
        {trend_where}
        GROUP BY year
        ORDER BY year
        """,
        params,
    )

    yearly_trend: List[YearlyPerformance] = []
    prev: Optional[YearlyPerformance] = None
    for row in yearly_rows:
        exp = float(row["total_exposure"] or 0.0)
        prem = float(row["total_premium"] or 0.0)
        claims = int(row["total_claims"] or 0)
        inc = float(row["total_incurred"] or 0.0)

        item = YearlyPerformance(
            year=int(row["year"]),
            policy_records=int(row["policy_records"]),
            distinct_insureds=int(row["distinct_insureds"]),
            total_exposure=round(exp, 2),
            total_premium=round(prem, 2),
            total_claims=claims,
            total_incurred=round(inc, 2),
            premium_per_exposure=round(_safe_div(prem, exp), 2),
            claim_frequency=round(_safe_div(claims, exp), 4),
            claim_severity=round(_safe_div(inc, claims), 2),
            loss_ratio_pct=round(_safe_div(inc, prem, 100.0), 2),
            policy_growth_pct=(
                round(_safe_div(int(row["policy_records"]) - prev.policy_records, prev.policy_records, 100.0), 2)
                if prev and prev.policy_records
                else None
            ),
            premium_growth_pct=(
                round(_safe_div(prem - prev.total_premium, prev.total_premium, 100.0), 2)
                if prev and prev.total_premium
                else None
            ),
            incurred_growth_pct=(
                round(_safe_div(inc - prev.total_incurred, prev.total_incurred, 100.0), 2)
                if prev and prev.total_incurred
                else None
            ),
        )
        yearly_trend.append(item)
        prev = item

    # Filter scope for KPIs & breakdowns (includes year if selected)
    kpi_clauses = list(where_clauses)
    kpi_params = list(params)
    if year is not None:
        kpi_clauses.append("year = ?")
        kpi_params.append(year)
    kpi_where = f"WHERE {' AND '.join(kpi_clauses)}" if kpi_clauses else ""

    agg = db.query_dicts(
        f"""
        SELECT
            COUNT(*) AS policy_records,
            CAST(COALESCE(SUM(total_exposure), 0) AS DOUBLE) AS total_exposure,
            CAST(COALESCE(SUM(total_premium), 0) AS DOUBLE) AS total_premium,
            CAST(COALESCE(SUM(total_claims), 0) AS BIGINT) AS total_claims,
            CAST(COALESCE(SUM(total_incurred), 0) AS DOUBLE) AS total_incurred
        FROM staging.motor_insurance_portfolio
        {kpi_where}
        """,
        kpi_params,
    )[0]

    total_records = int(agg["policy_records"] or 0)
    total_exp = float(agg["total_exposure"] or 0.0)
    total_prem = float(agg["total_premium"] or 0.0)
    total_claims = int(agg["total_claims"] or 0)
    total_inc = float(agg["total_incurred"] or 0.0)

    target_year = year if year is not None else (int(meta["years"][-1]) if meta["years"] else 2024)

    # Policy type breakdown (for selected year or all years combined)
    pt_rows = db.query_dicts(
        f"""
        SELECT
            policy_type,
            COUNT(*) AS policy_records,
            CAST(SUM(total_exposure) AS DOUBLE) AS total_exposure,
            CAST(SUM(total_premium) AS DOUBLE) AS total_premium,
            CAST(SUM(total_claims) AS BIGINT) AS total_claims,
            CAST(SUM(total_incurred) AS DOUBLE) AS total_incurred
        FROM staging.motor_insurance_portfolio
        {kpi_where}
        GROUP BY policy_type
        ORDER BY SUM(total_incurred) / NULLIF(SUM(total_premium), 0) DESC
        """,
        kpi_params,
    )

    policy_type_breakdown: List[PolicyTypeSummary] = []
    for row in pt_rows:
        recs = int(row["policy_records"])
        exp = float(row["total_exposure"] or 0.0)
        prem = float(row["total_premium"] or 0.0)
        claims = int(row["total_claims"] or 0)
        inc = float(row["total_incurred"] or 0.0)
        lr = round(_safe_div(inc, prem, 100.0), 2)
        exp_share = round(_safe_div(exp, total_exp, 100.0), 2)
        cred_score, cred_tier = compute_credibility(recs, claims)
        action, rationale = classify_management_action(lr, exp_share, cred_tier)

        policy_type_breakdown.append(
            PolicyTypeSummary(
                year=target_year,
                policy_type=str(row["policy_type"]),
                policy_records=recs,
                total_exposure=round(exp, 2),
                exposure_share_pct=exp_share,
                total_premium=round(prem, 2),
                total_claims=claims,
                total_incurred=round(inc, 2),
                premium_per_exposure=round(_safe_div(prem, exp), 2),
                claim_frequency=round(_safe_div(claims, exp), 4),
                claim_severity=round(_safe_div(inc, claims), 2),
                loss_ratio_pct=lr,
                credibility_score=cred_score,
                credibility_tier=cred_tier,
                management_action=action,
                action_rationale=rationale,
            )
        )

    # Vehicle age breakdown
    va_rows = db.query_dicts(
        f"""
        SELECT
            CASE
                WHEN vehicle_age IS NULL THEN 'Unknown'
                WHEN vehicle_age <= 2 THEN '0-2 years'
                WHEN vehicle_age BETWEEN 3 AND 5 THEN '3-5 years'
                WHEN vehicle_age BETWEEN 6 AND 10 THEN '6-10 years'
                WHEN vehicle_age BETWEEN 11 AND 15 THEN '11-15 years'
                ELSE '16+ years'
            END AS vehicle_age_band,
            COUNT(*) AS policy_records,
            CAST(SUM(total_exposure) AS DOUBLE) AS total_exposure,
            CAST(SUM(total_premium) AS DOUBLE) AS total_premium,
            CAST(SUM(total_claims) AS BIGINT) AS total_claims,
            CAST(SUM(total_incurred) AS DOUBLE) AS total_incurred
        FROM staging.motor_insurance_portfolio
        {kpi_where}
        GROUP BY vehicle_age_band
        ORDER BY SUM(total_incurred) / NULLIF(SUM(total_premium), 0) DESC
        """,
        kpi_params,
    )

    vehicle_age_breakdown: List[VehicleAgeBreakdown] = []
    for row in va_rows:
        recs = int(row["policy_records"])
        exp = float(row["total_exposure"] or 0.0)
        prem = float(row["total_premium"] or 0.0)
        claims = int(row["total_claims"] or 0)
        inc = float(row["total_incurred"] or 0.0)
        _, cred_tier = compute_credibility(recs, claims)
        vehicle_age_breakdown.append(
            VehicleAgeBreakdown(
                vehicle_age_band=str(row["vehicle_age_band"]),
                policy_records=recs,
                total_exposure=round(exp, 2),
                total_premium=round(prem, 2),
                total_claims=claims,
                total_incurred=round(inc, 2),
                claim_frequency=round(_safe_div(claims, exp), 4),
                claim_severity=round(_safe_div(inc, claims), 2),
                loss_ratio_pct=round(_safe_div(inc, prem, 100.0), 2),
                credibility_tier=cred_tier,
            )
        )

    # Business type breakdown
    bt_rows = db.query_dicts(
        f"""
        SELECT
            business_type,
            COUNT(*) AS policy_records,
            CAST(SUM(total_exposure) AS DOUBLE) AS total_exposure,
            CAST(SUM(total_premium) AS DOUBLE) AS total_premium,
            CAST(SUM(total_claims) AS BIGINT) AS total_claims,
            CAST(SUM(total_incurred) AS DOUBLE) AS total_incurred
        FROM staging.motor_insurance_portfolio
        {kpi_where}
        GROUP BY business_type
        ORDER BY SUM(total_incurred) / NULLIF(SUM(total_premium), 0) DESC
        """,
        kpi_params,
    )

    business_type_breakdown: List[BusinessTypeBreakdown] = []
    for row in bt_rows:
        exp = float(row["total_exposure"] or 0.0)
        prem = float(row["total_premium"] or 0.0)
        claims = int(row["total_claims"] or 0)
        inc = float(row["total_incurred"] or 0.0)
        business_type_breakdown.append(
            BusinessTypeBreakdown(
                business_type=str(row["business_type"]),
                policy_records=int(row["policy_records"]),
                total_exposure=round(exp, 2),
                total_premium=round(prem, 2),
                total_claims=claims,
                total_incurred=round(inc, 2),
                premium_per_exposure=round(_safe_div(prem, exp), 2),
                claim_frequency=round(_safe_div(claims, exp), 4),
                claim_severity=round(_safe_div(inc, claims), 2),
                loss_ratio_pct=round(_safe_div(inc, prem, 100.0), 2),
            )
        )

    kpis = PortfolioKPIs(
        total_premium=round(total_prem, 2),
        total_incurred=round(total_inc, 2),
        overall_loss_ratio_pct=round(_safe_div(total_inc, total_prem, 100.0), 2),
        total_policy_records=total_records,
        total_exposure=round(total_exp, 2),
        total_claims=total_claims,
        claim_frequency=round(_safe_div(total_claims, total_exp), 4),
        claim_severity=round(_safe_div(total_inc, total_claims), 2),
        premium_per_exposure=round(_safe_div(total_prem, total_exp), 2),
        available_years=[int(y) for y in (meta["years"] or [])],
        policy_types=[str(p) for p in (meta["policy_types"] or [])],
        business_types=[str(b) for b in (meta["business_types"] or [])],
        vehicle_age_bands=["0-2 years", "3-5 years", "6-10 years", "11-15 years", "16+ years", "Unknown"],
    )

    return OverviewResponse(
        kpis=kpis,
        yearly_trend=yearly_trend,
        policy_type_breakdown=policy_type_breakdown,
        vehicle_age_breakdown=vehicle_age_breakdown,
        business_type_breakdown=business_type_breakdown,
    )


def get_risk_matrix(
    db: InsuranceWarehouse = warehouse,
    year: int = 2024,
    policy_type: Optional[str] = None,
) -> RiskMatrixResponse:
    """Return Frequency vs Severity scatter, Vehicle Age x Business Type heatmap, and Driver Age risk."""
    db.initialize_if_needed()

    overview = get_overview(db=db, year=year)

    clauses = ["year = ?"]
    params: List[Any] = [year]
    if policy_type and policy_type != "ALL":
        clauses.append("policy_type = ?")
        params.append(policy_type)
    where_sql = f"WHERE {' AND '.join(clauses)}"

    heatmap_rows = db.query_dicts(
        f"""
        SELECT
            vehicle_age_band,
            business_type,
            SUM(policy_records) AS policy_records,
            SUM(total_exposure) AS total_exposure,
            SUM(total_premium) AS total_premium,
            SUM(total_claims) AS total_claims,
            SUM(total_incurred) AS total_incurred
        FROM analytics.vw_segment_matrix
        {where_sql}
        GROUP BY vehicle_age_band, business_type
        ORDER BY vehicle_age_band, business_type
        """,
        params,
    )

    heatmap: List[HeatmapCell] = []
    for row in heatmap_rows:
        recs = int(row["policy_records"])
        exp = float(row["total_exposure"] or 0.0)
        prem = float(row["total_premium"] or 0.0)
        claims = int(row["total_claims"] or 0)
        inc = float(row["total_incurred"] or 0.0)
        _, cred_tier = compute_credibility(recs, claims)
        heatmap.append(
            HeatmapCell(
                vehicle_age_band=str(row["vehicle_age_band"]),
                business_type=str(row["business_type"]),
                policy_records=recs,
                total_exposure=round(exp, 2),
                total_premium=round(prem, 2),
                total_claims=claims,
                total_incurred=round(inc, 2),
                claim_frequency=round(_safe_div(claims, exp), 4),
                claim_severity=round(_safe_div(inc, claims), 2),
                loss_ratio_pct=round(_safe_div(inc, prem, 100.0), 2),
                credibility_tier=cred_tier,
            )
        )

    driver_rows = db.query_dicts(
        f"""
        SELECT
            driver_age_band,
            SUM(policy_records) AS policy_records,
            SUM(total_exposure) AS total_exposure,
            SUM(total_premium) AS total_premium,
            SUM(total_claims) AS total_claims,
            SUM(total_incurred) AS total_incurred
        FROM analytics.vw_segment_matrix
        {where_sql}
        GROUP BY driver_age_band
        ORDER BY SUM(total_incurred) / NULLIF(SUM(total_premium), 0) DESC
        """,
        params,
    )

    driver_metrics: List[DriverAgeMetric] = []
    for row in driver_rows:
        recs = int(row["policy_records"])
        exp = float(row["total_exposure"] or 0.0)
        prem = float(row["total_premium"] or 0.0)
        claims = int(row["total_claims"] or 0)
        inc = float(row["total_incurred"] or 0.0)
        _, cred_tier = compute_credibility(recs, claims)
        driver_metrics.append(
            DriverAgeMetric(
                driver_age_band=str(row["driver_age_band"]),
                policy_records=recs,
                total_exposure=round(exp, 2),
                total_claims=claims,
                claim_frequency=round(_safe_div(claims, exp), 4),
                claim_severity=round(_safe_div(inc, claims), 2),
                loss_ratio_pct=round(_safe_div(inc, prem, 100.0), 2),
                credibility_tier=cred_tier,
            )
        )

    return RiskMatrixResponse(
        year=year,
        policy_type_scatter=overview.policy_type_breakdown,
        vehicle_business_heatmap=heatmap,
        driver_age_breakdown=driver_metrics,
    )


def get_segments(
    db: InsuranceWarehouse = warehouse,
    year: Optional[int] = 2024,
    policy_type: Optional[str] = None,
    business_type: Optional[str] = None,
    vehicle_age_band: Optional[str] = None,
    action_filter: Optional[str] = None,
    min_records: int = 1,
) -> SegmentsResponse:
    """Query granular multi-dimensional portfolio segments with credibility & management action."""
    db.initialize_if_needed()

    clauses: List[str] = []
    params: List[Any] = []
    if year is not None:
        clauses.append("year = ?")
        params.append(year)
    if policy_type and policy_type != "ALL":
        clauses.append("policy_type = ?")
        params.append(policy_type)
    if business_type and business_type != "ALL":
        clauses.append("business_type = ?")
        params.append(business_type)
    if vehicle_age_band and vehicle_age_band != "ALL":
        clauses.append("vehicle_age_band = ?")
        params.append(vehicle_age_band)

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    rows = db.query_dicts(
        f"""
        SELECT
            policy_type,
            business_type,
            vehicle_age_band,
            driver_age_band,
            SUM(policy_records) AS policy_records,
            SUM(total_exposure) AS total_exposure,
            SUM(total_premium) AS total_premium,
            SUM(total_claims) AS total_claims,
            SUM(total_incurred) AS total_incurred
        FROM analytics.vw_segment_matrix
        {where_sql}
        GROUP BY policy_type, business_type, vehicle_age_band, driver_age_band
        HAVING SUM(policy_records) >= ?
        ORDER BY SUM(total_incurred) / NULLIF(SUM(total_premium), 0) DESC
        """,
        [*params, min_records],
    )

    total_exp_scope = sum(float(r["total_exposure"] or 0.0) for r in rows)
    segments: List[SegmentRow] = []

    for row in rows:
        recs = int(row["policy_records"])
        exp = float(row["total_exposure"] or 0.0)
        prem = float(row["total_premium"] or 0.0)
        claims = int(row["total_claims"] or 0)
        inc = float(row["total_incurred"] or 0.0)
        lr = round(_safe_div(inc, prem, 100.0), 2)
        exp_share = round(_safe_div(exp, total_exp_scope, 100.0), 2)
        cred_score, cred_tier = compute_credibility(recs, claims)
        action, _ = classify_management_action(lr, exp_share, cred_tier)

        if action_filter and action_filter != "ALL" and action != action_filter:
            continue

        segments.append(
            SegmentRow(
                policy_type=str(row["policy_type"]),
                business_type=str(row["business_type"]),
                vehicle_age_band=str(row["vehicle_age_band"]),
                driver_age_band=str(row["driver_age_band"]),
                policy_records=recs,
                total_exposure=round(exp, 2),
                exposure_share_pct=exp_share,
                total_premium=round(prem, 2),
                total_claims=claims,
                total_incurred=round(inc, 2),
                premium_per_exposure=round(_safe_div(prem, exp), 2),
                claim_frequency=round(_safe_div(claims, exp), 4),
                claim_severity=round(_safe_div(inc, claims), 2),
                loss_ratio_pct=lr,
                credibility_score=cred_score,
                credibility_tier=cred_tier,
                management_action=action,
            )
        )

    return SegmentsResponse(
        year=year,
        total_matching_segments=len(segments),
        segments=segments,
    )


def export_segments_csv(segments: List[SegmentRow]) -> str:
    """Serialize filtered segment analytics into CSV format."""
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "policy_type",
            "business_type",
            "vehicle_age_band",
            "driver_age_band",
            "policy_records",
            "total_exposure",
            "exposure_share_pct",
            "total_premium",
            "total_claims",
            "total_incurred",
            "premium_per_exposure",
            "claim_frequency",
            "claim_severity",
            "loss_ratio_pct",
            "credibility_score",
            "credibility_tier",
            "management_action",
        ]
    )
    for seg in segments:
        writer.writerow(
            [
                seg.policy_type,
                seg.business_type,
                seg.vehicle_age_band,
                seg.driver_age_band,
                seg.policy_records,
                seg.total_exposure,
                seg.exposure_share_pct,
                seg.total_premium,
                seg.total_claims,
                seg.total_incurred,
                seg.premium_per_exposure,
                seg.claim_frequency,
                seg.claim_severity,
                seg.loss_ratio_pct,
                seg.credibility_score,
                seg.credibility_tier,
                seg.management_action,
            ]
        )
    return buf.getvalue()

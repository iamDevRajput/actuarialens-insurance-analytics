from __future__ import annotations

from app.data.generator import validate_csv_headers
from app.db.warehouse import InsuranceWarehouse
from app.schemas.portfolio import PolicyLeverInput, SimulationRequest
from app.services.analytics import (
    classify_management_action,
    compute_credibility,
    get_overview,
    get_segments,
)
from app.services.simulator import run_repricing_simulation


def test_credibility_tiers_and_small_sample_guard():
    low_score, low_tier = compute_credibility(policy_records=15, total_claims=12)
    assert low_tier == "Low Credibility"
    assert low_score < 0.5

    partial_score, partial_tier = compute_credibility(policy_records=180, total_claims=120)
    assert partial_tier == "Partial Credibility"
    assert 0.5 <= partial_score < 0.85

    full_score, full_tier = compute_credibility(policy_records=900, total_claims=350)
    assert full_tier == "Full Credibility"
    assert full_score == 1.0


def test_management_action_classification_rules():
    action_rev, _ = classify_management_action(104.2, 4.8, "Full Credibility")
    assert action_rev == "Review"

    action_mon, _ = classify_management_action(264.0, 0.2, "Low Credibility")
    assert action_mon == "Monitor"

    action_grow, _ = classify_management_action(61.5, 5.0, "Full Credibility")
    assert action_grow == "Grow"

    action_maint, _ = classify_management_action(67.5, 55.0, "Full Credibility")
    assert action_maint == "Maintain"


def test_pipeline_cleans_anomalies_and_reconciles(isolated_warehouse: InsuranceWarehouse):
    audit = isolated_warehouse.get_audit_report()
    assert audit["raw_rows"] > audit["staging_rows"]
    assert audit["staging_rows"] == 4000
    check_map = {c["check_name"]: c for c in audit["checks"]}
    assert check_map["Vehicle Age 'NA' / Blank Values"]["issues_detected"] == 2
    assert check_map["Driving Licence Age 'NA' / Blank"]["issues_detected"] == 2
    assert check_map["Scientific Notation Incurred Residuals"]["issues_detected"] >= 1


def test_overview_and_simulator_math(isolated_warehouse: InsuranceWarehouse):
    overview = get_overview(db=isolated_warehouse, year=2024)
    assert overview.kpis.total_policy_records > 0
    assert len(overview.yearly_trend) == 3

    baseline_req = SimulationRequest(
        base_year=2024,
        expense_ratio_pct=24.0,
        levers=[PolicyLeverInput(policy_type="COMP_N", rate_change_pct=0.0)],
    )
    base_res = run_repricing_simulation(baseline_req, db=isolated_warehouse)

    reprice_req = SimulationRequest(
        base_year=2024,
        expense_ratio_pct=24.0,
        levers=[
            PolicyLeverInput(
                policy_type="COMP_N",
                rate_change_pct=25.0,
                frequency_change_pct=-15.0,
            )
        ],
    )
    rep_res = run_repricing_simulation(reprice_req, db=isolated_warehouse)

    assert rep_res.projected_total_premium > base_res.baseline_total_premium
    assert rep_res.projected_loss_ratio_pct < base_res.baseline_loss_ratio_pct
    assert rep_res.net_underwriting_impact > 0


def test_segments_filtering_returns_coherent_exposure(isolated_warehouse: InsuranceWarehouse):
    segs = get_segments(db=isolated_warehouse, year=2024, policy_type="COMP_N")
    assert segs.total_matching_segments > 0
    assert all(s.policy_type == "COMP_N" for s in segs.segments)
    total_share = sum(s.exposure_share_pct for s in segs.segments)
    assert 99.5 <= total_share <= 100.5


def test_csv_header_validation():
    ok, _, delim = validate_csv_headers(
        b"insured_id;year;policy_type;business_type;total_premium;total_claims;total_incurred;total_exposure\n1;2024;CC;P;100;0;0;1\n"
    )
    assert ok is True
    assert delim == ";"

    bad, _, msg = validate_csv_headers(b"insured_id,year\n1,2024\n")
    assert bad is False
    assert "Missing required columns" in msg

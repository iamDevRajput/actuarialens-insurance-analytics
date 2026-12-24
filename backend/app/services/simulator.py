from __future__ import annotations

from typing import Dict, List

from app.db.warehouse import InsuranceWarehouse, warehouse
from app.schemas.portfolio import (
    PolicyLeverInput,
    SimulatedPolicyOutcome,
    SimulationRequest,
    SimulationResponse,
)
from app.services.analytics import (
    _safe_div,
    classify_management_action,
    compute_credibility,
)


def run_repricing_simulation(
    request: SimulationRequest,
    db: InsuranceWarehouse = warehouse,
) -> SimulationResponse:
    """
    Simulate underwriting rate, frequency, severity, and exposure interventions.

    Applies policy-type-level levers on top of the selected base year's actual
    actuarial metrics and recalculates portfolio loss ratio, combined ratio
    (including expense ratio), underwriting profit impact, and updated management actions.
    """
    db.initialize_if_needed()

    rows = db.query_dicts(
        """
        SELECT
            policy_type,
            policy_records,
            total_exposure,
            exposure_share_pct,
            total_premium,
            total_claims,
            total_incurred,
            loss_ratio_pct
        FROM analytics.vw_policy_type_performance
        WHERE year = ?
        ORDER BY loss_ratio_pct DESC
        """,
        [request.base_year],
    )

    if not rows:
        raise ValueError(f"No portfolio records found for base_year={request.base_year}")

    lever_map: Dict[str, PolicyLeverInput] = {
        lever.policy_type: lever for lever in request.levers
    }

    baseline_total_prem = 0.0
    projected_total_prem = 0.0
    baseline_total_inc = 0.0
    projected_total_inc = 0.0
    projected_exposures: Dict[str, float] = {}

    preliminary = []
    for row in rows:
        pt = str(row["policy_type"])
        recs = int(row["policy_records"])
        exp = float(row["total_exposure"] or 0.0)
        exp_share = float(row["exposure_share_pct"] or 0.0)
        prem = float(row["total_premium"] or 0.0)
        claims = int(row["total_claims"] or 0)
        inc = float(row["total_incurred"] or 0.0)

        lever = lever_map.get(pt)
        rate_mult = 1.0 + (lever.rate_change_pct / 100.0 if lever else 0.0)
        freq_mult = 1.0 + (lever.frequency_change_pct / 100.0 if lever else 0.0)
        sev_mult = 1.0 + (lever.severity_change_pct / 100.0 if lever else 0.0)
        exp_mult = 1.0 + (lever.exposure_growth_pct / 100.0 if lever else 0.0)

        proj_exp = exp * exp_mult
        proj_prem = prem * rate_mult * exp_mult
        proj_inc = inc * freq_mult * sev_mult * exp_mult

        baseline_total_prem += prem
        projected_total_prem += proj_prem
        baseline_total_inc += inc
        projected_total_inc += proj_inc
        projected_exposures[pt] = proj_exp

        preliminary.append(
            {
                "policy_type": pt,
                "recs": recs,
                "claims": claims,
                "exp_share": exp_share,
                "prem": prem,
                "proj_prem": proj_prem,
                "inc": inc,
                "proj_inc": proj_inc,
                "proj_claims": int(round(claims * freq_mult * exp_mult)),
                "proj_recs": max(1, int(round(recs * exp_mult))),
            }
        )

    total_proj_exp = sum(projected_exposures.values())
    outcomes: List[SimulatedPolicyOutcome] = []

    for item in preliminary:
        pt = item["policy_type"]
        base_lr = round(_safe_div(item["inc"], item["prem"], 100.0), 2)
        proj_lr = round(_safe_div(item["proj_inc"], item["proj_prem"], 100.0), 2)

        _, base_cred = compute_credibility(item["recs"], item["claims"])
        base_action, _ = classify_management_action(base_lr, item["exp_share"], base_cred)

        proj_share = _safe_div(projected_exposures[pt], total_proj_exp, 100.0)
        _, proj_cred = compute_credibility(item["proj_recs"], item["proj_claims"])
        proj_action, _ = classify_management_action(proj_lr, proj_share, proj_cred)

        expense_mult = request.expense_ratio_pct / 100.0
        base_profit = item["prem"] * (1.0 - expense_mult) - item["inc"]
        proj_profit = item["proj_prem"] * (1.0 - expense_mult) - item["proj_inc"]

        outcomes.append(
            SimulatedPolicyOutcome(
                policy_type=pt,
                baseline_premium=round(item["prem"], 2),
                projected_premium=round(item["proj_prem"], 2),
                baseline_incurred=round(item["inc"], 2),
                projected_incurred=round(item["proj_inc"], 2),
                baseline_loss_ratio_pct=base_lr,
                projected_loss_ratio_pct=proj_lr,
                baseline_action=base_action,
                projected_action=proj_action,
                underwriting_profit_delta=round(proj_profit - base_profit, 2),
            )
        )

    base_lr_total = round(_safe_div(baseline_total_inc, baseline_total_prem, 100.0), 2)
    proj_lr_total = round(_safe_div(projected_total_inc, projected_total_prem, 100.0), 2)

    base_combined = round(base_lr_total + request.expense_ratio_pct, 2)
    proj_combined = round(proj_lr_total + request.expense_ratio_pct, 2)

    expense_mult = request.expense_ratio_pct / 100.0
    base_total_profit = baseline_total_prem * (1.0 - expense_mult) - baseline_total_inc
    proj_total_profit = projected_total_prem * (1.0 - expense_mult) - projected_total_inc

    return SimulationResponse(
        base_year=request.base_year,
        expense_ratio_pct=request.expense_ratio_pct,
        baseline_total_premium=round(baseline_total_prem, 2),
        projected_total_premium=round(projected_total_prem, 2),
        baseline_total_incurred=round(baseline_total_inc, 2),
        projected_total_incurred=round(projected_total_inc, 2),
        baseline_loss_ratio_pct=base_lr_total,
        projected_loss_ratio_pct=proj_lr_total,
        baseline_combined_ratio_pct=base_combined,
        projected_combined_ratio_pct=proj_combined,
        net_underwriting_impact=round(proj_total_profit - base_total_profit, 2),
        policy_outcomes=outcomes,
    )

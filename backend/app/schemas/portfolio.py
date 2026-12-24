from __future__ import annotations

from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, Field, field_validator


ManagementAction = Literal["Grow", "Maintain", "Monitor", "Review"]
CredibilityTier = Literal["Full Credibility", "Partial Credibility", "Low Credibility"]


class YearlyPerformance(BaseModel):
    year: int
    policy_records: int
    distinct_insureds: int
    total_exposure: float
    total_premium: float
    total_claims: int
    total_incurred: float
    premium_per_exposure: float
    claim_frequency: float
    claim_severity: float
    loss_ratio_pct: float
    policy_growth_pct: Optional[float] = None
    premium_growth_pct: Optional[float] = None
    incurred_growth_pct: Optional[float] = None


class PortfolioKPIs(BaseModel):
    total_premium: float
    total_incurred: float
    overall_loss_ratio_pct: float
    total_policy_records: int
    total_exposure: float
    total_claims: int
    claim_frequency: float
    claim_severity: float
    premium_per_exposure: float
    available_years: List[int]
    policy_types: List[str]
    business_types: List[str]
    vehicle_age_bands: List[str]


class PolicyTypeSummary(BaseModel):
    year: int
    policy_type: str
    policy_records: int
    total_exposure: float
    exposure_share_pct: float
    total_premium: float
    total_claims: int
    total_incurred: float
    premium_per_exposure: float
    claim_frequency: float
    claim_severity: float
    loss_ratio_pct: float
    credibility_score: float
    credibility_tier: CredibilityTier
    management_action: ManagementAction
    action_rationale: str


class VehicleAgeBreakdown(BaseModel):
    vehicle_age_band: str
    policy_records: int
    total_exposure: float
    total_premium: float
    total_claims: int
    total_incurred: float
    claim_frequency: float
    claim_severity: float
    loss_ratio_pct: float
    credibility_tier: CredibilityTier


class BusinessTypeBreakdown(BaseModel):
    business_type: str
    policy_records: int
    total_exposure: float
    total_premium: float
    total_claims: int
    total_incurred: float
    premium_per_exposure: float
    claim_frequency: float
    claim_severity: float
    loss_ratio_pct: float


class OverviewResponse(BaseModel):
    kpis: PortfolioKPIs
    yearly_trend: List[YearlyPerformance]
    policy_type_breakdown: List[PolicyTypeSummary]
    vehicle_age_breakdown: List[VehicleAgeBreakdown]
    business_type_breakdown: List[BusinessTypeBreakdown]


class SegmentRow(BaseModel):
    policy_type: str
    business_type: str
    vehicle_age_band: str
    driver_age_band: str
    policy_records: int
    total_exposure: float
    exposure_share_pct: float
    total_premium: float
    total_claims: int
    total_incurred: float
    premium_per_exposure: float
    claim_frequency: float
    claim_severity: float
    loss_ratio_pct: float
    credibility_score: float
    credibility_tier: CredibilityTier
    management_action: ManagementAction


class SegmentsResponse(BaseModel):
    year: Optional[int]
    total_matching_segments: int
    segments: List[SegmentRow]


class HeatmapCell(BaseModel):
    vehicle_age_band: str
    business_type: str
    policy_records: int
    total_exposure: float
    total_premium: float
    total_claims: int
    total_incurred: float
    claim_frequency: float
    claim_severity: float
    loss_ratio_pct: float
    credibility_tier: CredibilityTier


class DriverAgeMetric(BaseModel):
    driver_age_band: str
    policy_records: int
    total_exposure: float
    total_claims: int
    claim_frequency: float
    claim_severity: float
    loss_ratio_pct: float
    credibility_tier: CredibilityTier


class RiskMatrixResponse(BaseModel):
    year: int
    policy_type_scatter: List[PolicyTypeSummary]
    vehicle_business_heatmap: List[HeatmapCell]
    driver_age_breakdown: List[DriverAgeMetric]


class DataQualityCheck(BaseModel):
    check_name: str
    layer: str
    issues_detected: int
    resolution: str
    status: Literal["passed", "remediated", "warning"]


class DataQualityResponse(BaseModel):
    dataset_source: str
    raw_rows: int
    staging_rows: int
    rows_filtered_or_deduped: int
    raw_distinct_insureds: int
    staging_distinct_insureds: int
    checks: List[DataQualityCheck]


class PolicyLeverInput(BaseModel):
    policy_type: str
    rate_change_pct: float = Field(default=0.0, ge=-50.0, le=100.0)
    frequency_change_pct: float = Field(default=0.0, ge=-50.0, le=50.0)
    severity_change_pct: float = Field(default=0.0, ge=-50.0, le=50.0)
    exposure_growth_pct: float = Field(default=0.0, ge=-80.0, le=100.0)

    @field_validator("policy_type")
    @classmethod
    def normalize_policy_type(cls, value: str) -> str:
        cleaned = value.strip().upper()
        if not cleaned:
            raise ValueError("policy_type cannot be empty")
        return cleaned


class SimulationRequest(BaseModel):
    base_year: int = Field(default=2024, ge=2000, le=2100)
    expense_ratio_pct: float = Field(default=24.0, ge=0.0, le=60.0)
    levers: List[PolicyLeverInput] = Field(min_length=1, max_length=20)


class SimulatedPolicyOutcome(BaseModel):
    policy_type: str
    baseline_premium: float
    projected_premium: float
    baseline_incurred: float
    projected_incurred: float
    baseline_loss_ratio_pct: float
    projected_loss_ratio_pct: float
    baseline_action: ManagementAction
    projected_action: ManagementAction
    underwriting_profit_delta: float


class SimulationResponse(BaseModel):
    base_year: int
    expense_ratio_pct: float
    baseline_total_premium: float
    projected_total_premium: float
    baseline_total_incurred: float
    projected_total_incurred: float
    baseline_loss_ratio_pct: float
    projected_loss_ratio_pct: float
    baseline_combined_ratio_pct: float
    projected_combined_ratio_pct: float
    net_underwriting_impact: float
    policy_outcomes: List[SimulatedPolicyOutcome]

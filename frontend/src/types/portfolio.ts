export type ManagementAction = "Grow" | "Maintain" | "Monitor" | "Review";
export type CredibilityTier = "Full Credibility" | "Partial Credibility" | "Low Credibility";

export interface YearlyPerformance {
  year: number;
  policy_records: number;
  distinct_insureds: number;
  total_exposure: number;
  total_premium: number;
  total_claims: number;
  total_incurred: number;
  premium_per_exposure: number;
  claim_frequency: number;
  claim_severity: number;
  loss_ratio_pct: number;
  policy_growth_pct: number | null;
  premium_growth_pct: number | null;
  incurred_growth_pct: number | null;
}

export interface PortfolioKPIs {
  total_premium: number;
  total_incurred: number;
  overall_loss_ratio_pct: number;
  total_policy_records: number;
  total_exposure: number;
  total_claims: number;
  claim_frequency: number;
  claim_severity: number;
  premium_per_exposure: number;
  available_years: number[];
  policy_types: string[];
  business_types: string[];
  vehicle_age_bands: string[];
}

export interface PolicyTypeSummary {
  year: number;
  policy_type: string;
  policy_records: number;
  total_exposure: number;
  exposure_share_pct: number;
  total_premium: number;
  total_claims: number;
  total_incurred: number;
  premium_per_exposure: number;
  claim_frequency: number;
  claim_severity: number;
  loss_ratio_pct: number;
  credibility_score: number;
  credibility_tier: CredibilityTier;
  management_action: ManagementAction;
  action_rationale: string;
}

export interface VehicleAgeBreakdown {
  vehicle_age_band: string;
  policy_records: number;
  total_exposure: number;
  total_premium: number;
  total_claims: number;
  total_incurred: number;
  claim_frequency: number;
  claim_severity: number;
  loss_ratio_pct: number;
  credibility_tier: CredibilityTier;
}

export interface BusinessTypeBreakdown {
  business_type: string;
  policy_records: number;
  total_exposure: number;
  total_premium: number;
  total_claims: number;
  total_incurred: number;
  premium_per_exposure: number;
  claim_frequency: number;
  claim_severity: number;
  loss_ratio_pct: number;
}

export interface OverviewResponse {
  kpis: PortfolioKPIs;
  yearly_trend: YearlyPerformance[];
  policy_type_breakdown: PolicyTypeSummary[];
  vehicle_age_breakdown: VehicleAgeBreakdown[];
  business_type_breakdown: BusinessTypeBreakdown[];
}

export interface SegmentRow {
  policy_type: string;
  business_type: string;
  vehicle_age_band: string;
  driver_age_band: string;
  policy_records: number;
  total_exposure: number;
  exposure_share_pct: number;
  total_premium: number;
  total_claims: number;
  total_incurred: number;
  premium_per_exposure: number;
  claim_frequency: number;
  claim_severity: number;
  loss_ratio_pct: number;
  credibility_score: number;
  credibility_tier: CredibilityTier;
  management_action: ManagementAction;
}

export interface SegmentsResponse {
  year: number | null;
  total_matching_segments: number;
  segments: SegmentRow[];
}

export interface HeatmapCell {
  vehicle_age_band: string;
  business_type: string;
  policy_records: number;
  total_exposure: number;
  total_premium: number;
  total_claims: number;
  total_incurred: number;
  claim_frequency: number;
  claim_severity: number;
  loss_ratio_pct: number;
  credibility_tier: CredibilityTier;
}

export interface DriverAgeMetric {
  driver_age_band: string;
  policy_records: number;
  total_exposure: number;
  total_claims: number;
  claim_frequency: number;
  claim_severity: number;
  loss_ratio_pct: number;
  credibility_tier: CredibilityTier;
}

export interface RiskMatrixResponse {
  year: number;
  policy_type_scatter: PolicyTypeSummary[];
  vehicle_business_heatmap: HeatmapCell[];
  driver_age_breakdown: DriverAgeMetric[];
}

export interface DataQualityCheck {
  check_name: string;
  layer: string;
  issues_detected: number;
  resolution: string;
  status: "passed" | "remediated" | "warning";
}

export interface DataQualityResponse {
  dataset_source: string;
  raw_rows: number;
  staging_rows: number;
  rows_filtered_or_deduped: number;
  raw_distinct_insureds: number;
  staging_distinct_insureds: number;
  checks: DataQualityCheck[];
}

export interface PolicyLeverInput {
  policy_type: string;
  rate_change_pct: number;
  frequency_change_pct: number;
  severity_change_pct: number;
  exposure_growth_pct: number;
}

export interface SimulationRequest {
  base_year: number;
  expense_ratio_pct: number;
  levers: PolicyLeverInput[];
}

export interface SimulatedPolicyOutcome {
  policy_type: string;
  baseline_premium: number;
  projected_premium: number;
  baseline_incurred: number;
  projected_incurred: number;
  baseline_loss_ratio_pct: number;
  projected_loss_ratio_pct: number;
  baseline_action: ManagementAction;
  projected_action: ManagementAction;
  underwriting_profit_delta: number;
}

export interface SimulationResponse {
  base_year: number;
  expense_ratio_pct: number;
  baseline_total_premium: number;
  projected_total_premium: number;
  baseline_total_incurred: number;
  projected_total_incurred: number;
  baseline_loss_ratio_pct: number;
  projected_loss_ratio_pct: number;
  baseline_combined_ratio_pct: number;
  projected_combined_ratio_pct: number;
  net_underwriting_impact: number;
  policy_outcomes: SimulatedPolicyOutcome[];
}

export type ActiveTab = "overview" | "risk" | "actions" | "simulator" | "pipeline";

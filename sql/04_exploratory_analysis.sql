-- ============================================================
-- ActuariaLens - Motor Insurance Portfolio Analytics
-- 04 - Exploratory Actuarial Analysis Queries
-- ============================================================

-- 1. Yearly Portfolio Growth & Loss Ratio Trajectory
WITH yearly AS (
    SELECT
        year,
        COUNT(*) AS policy_records,
        COUNT(DISTINCT insured_id) AS distinct_insureds,
        SUM(total_exposure) AS total_exposure,
        SUM(total_premium) AS total_premium,
        SUM(total_claims) AS total_claims,
        SUM(total_incurred) AS total_incurred
    FROM staging.motor_insurance_portfolio
    GROUP BY year
)
SELECT
    year,
    policy_records,
    distinct_insureds,
    ROUND(total_exposure, 2) AS total_exposure,
    ROUND(total_premium, 2) AS total_premium,
    total_claims,
    ROUND(total_incurred, 2) AS total_incurred,
    ROUND(total_premium / NULLIF(total_exposure, 0), 2) AS premium_per_exposure,
    ROUND(total_claims / NULLIF(total_exposure, 0), 4) AS claim_frequency,
    ROUND(total_incurred / NULLIF(total_claims, 0), 2) AS claim_severity,
    ROUND(100.0 * total_incurred / NULLIF(total_premium, 0), 2) AS loss_ratio_pct
FROM yearly
ORDER BY year;

-- 2. Policy Type x Business Type Loss Ratio Interaction
SELECT
    year,
    policy_type,
    business_type,
    COUNT(*) AS policy_records,
    ROUND(SUM(total_exposure), 2) AS total_exposure,
    ROUND(SUM(total_premium), 2) AS total_premium,
    SUM(total_claims) AS total_claims,
    ROUND(SUM(total_incurred), 2) AS total_incurred,
    ROUND(SUM(total_claims) / NULLIF(SUM(total_exposure), 0), 4) AS claim_frequency,
    ROUND(SUM(total_incurred) / NULLIF(SUM(total_claims), 0), 2) AS claim_severity,
    ROUND(100.0 * SUM(total_incurred) / NULLIF(SUM(total_premium), 0), 2) AS loss_ratio_pct
FROM staging.motor_insurance_portfolio
GROUP BY year, policy_type, business_type
ORDER BY year DESC, loss_ratio_pct DESC;

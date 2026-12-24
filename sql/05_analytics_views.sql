-- ============================================================
-- ActuariaLens - Motor Insurance Portfolio Analytics
-- 05 - Analytical Views Layer
-- ============================================================

CREATE OR REPLACE VIEW analytics.vw_portfolio_yearly_summary AS
SELECT
    year,
    COUNT(*) AS policy_records,
    COUNT(DISTINCT insured_id) AS distinct_insureds,
    CAST(SUM(total_exposure) AS DOUBLE) AS total_exposure,
    CAST(SUM(total_premium) AS DOUBLE) AS total_premium,
    CAST(SUM(total_claims) AS BIGINT) AS total_claims,
    CAST(SUM(total_incurred) AS DOUBLE) AS total_incurred,
    CAST(SUM(total_premium) / NULLIF(SUM(total_exposure), 0) AS DOUBLE) AS premium_per_exposure,
    CAST(SUM(total_claims) / NULLIF(SUM(total_exposure), 0) AS DOUBLE) AS claim_frequency,
    CAST(SUM(total_incurred) / NULLIF(SUM(total_claims), 0) AS DOUBLE) AS claim_severity,
    CAST(100.0 * SUM(total_incurred) / NULLIF(SUM(total_premium), 0) AS DOUBLE) AS loss_ratio_pct
FROM staging.motor_insurance_portfolio
GROUP BY year;

CREATE OR REPLACE VIEW analytics.vw_policy_type_performance AS
WITH base AS (
    SELECT
        year,
        policy_type,
        COUNT(*) AS policy_records,
        CAST(SUM(total_exposure) AS DOUBLE) AS total_exposure,
        CAST(SUM(total_premium) AS DOUBLE) AS total_premium,
        CAST(SUM(total_claims) AS BIGINT) AS total_claims,
        CAST(SUM(total_incurred) AS DOUBLE) AS total_incurred
    FROM staging.motor_insurance_portfolio
    GROUP BY year, policy_type
),
totals AS (
    SELECT year, SUM(total_exposure) AS year_exposure
    FROM base
    GROUP BY year
)
SELECT
    b.year,
    b.policy_type,
    b.policy_records,
    b.total_exposure,
    100.0 * b.total_exposure / NULLIF(t.year_exposure, 0) AS exposure_share_pct,
    b.total_premium,
    b.total_claims,
    b.total_incurred,
    b.total_premium / NULLIF(b.total_exposure, 0) AS premium_per_exposure,
    b.total_claims / NULLIF(b.total_exposure, 0) AS claim_frequency,
    b.total_incurred / NULLIF(b.total_claims, 0) AS claim_severity,
    100.0 * b.total_incurred / NULLIF(b.total_premium, 0) AS loss_ratio_pct
FROM base b
JOIN totals t ON b.year = t.year;

CREATE OR REPLACE VIEW analytics.vw_segment_matrix AS
SELECT
    year,
    policy_type,
    business_type,
    CASE
        WHEN vehicle_age IS NULL THEN 'Unknown'
        WHEN vehicle_age <= 2 THEN '0-2 years'
        WHEN vehicle_age BETWEEN 3 AND 5 THEN '3-5 years'
        WHEN vehicle_age BETWEEN 6 AND 10 THEN '6-10 years'
        WHEN vehicle_age BETWEEN 11 AND 15 THEN '11-15 years'
        ELSE '16+ years'
    END AS vehicle_age_band,
    CASE
        WHEN driver_age IS NULL THEN 'Unknown'
        WHEN driver_age < 25 THEN 'Under 25'
        WHEN driver_age BETWEEN 25 AND 34 THEN '25-34'
        WHEN driver_age BETWEEN 35 AND 44 THEN '35-44'
        WHEN driver_age BETWEEN 45 AND 54 THEN '45-54'
        WHEN driver_age BETWEEN 55 AND 64 THEN '55-64'
        ELSE '65+'
    END AS driver_age_band,
    COUNT(*) AS policy_records,
    CAST(SUM(total_exposure) AS DOUBLE) AS total_exposure,
    CAST(SUM(total_premium) AS DOUBLE) AS total_premium,
    CAST(SUM(total_claims) AS BIGINT) AS total_claims,
    CAST(SUM(total_incurred) AS DOUBLE) AS total_incurred
FROM staging.motor_insurance_portfolio
GROUP BY
    year,
    policy_type,
    business_type,
    vehicle_age_band,
    driver_age_band;

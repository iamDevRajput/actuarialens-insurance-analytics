-- ============================================================
-- ActuariaLens - Motor Insurance Portfolio Analytics
-- 03 - Staging Cleaning & Type Conversion
-- Standardizes NA values to NULL, trims strings, parses scientific
-- notation safely, and deduplicates by (insured_id, year).
-- ============================================================

DROP TABLE IF EXISTS staging.motor_insurance_portfolio;

CREATE TABLE staging.motor_insurance_portfolio AS
WITH cleaned AS (
    SELECT
        TRY_CAST(TRIM(insured_id) AS BIGINT) AS insured_id,
        TRY_CAST(TRIM(year) AS SMALLINT) AS year,
        UPPER(NULLIF(TRIM(policy_type), '')) AS policy_type,
        UPPER(NULLIF(TRIM(policy_status), '')) AS policy_status,
        UPPER(NULLIF(TRIM(business_type), '')) AS business_type,
        NULLIF(NULLIF(UPPER(TRIM(payment_frequency)), 'NA'), '') AS payment_frequency,
        TRY_CAST(NULLIF(UPPER(TRIM(bonus_score)), 'NA') AS INTEGER) AS bonus_score,
        TRY_CAST(NULLIF(UPPER(TRIM(driver_age)), 'NA') AS SMALLINT) AS driver_age,
        TRY_CAST(NULLIF(UPPER(TRIM(vehicle_age)), 'NA') AS SMALLINT) AS vehicle_age,
        TRY_CAST(NULLIF(UPPER(TRIM(age_driving_licence)), 'NA') AS SMALLINT) AS age_driving_licence,
        NULLIF(NULLIF(UPPER(TRIM(fuel_type)), 'NA'), '') AS fuel_type,
        TRY_CAST(NULLIF(UPPER(TRIM(vehicle_value)), 'NA') AS DECIMAL(18, 4)) AS vehicle_value,
        TRY_CAST(NULLIF(UPPER(TRIM(seats)), 'NA') AS SMALLINT) AS seats,
        TRY_CAST(NULLIF(UPPER(TRIM(power_to_weight_ratio)), 'NA') AS DECIMAL(18, 4)) AS power_to_weight_ratio,
        NULLIF(NULLIF(TRIM(vehicle_brand), 'NA'), '') AS vehicle_brand,
        NULLIF(NULLIF(TRIM(municipality_type), 'NA'), '') AS municipality_type,
        NULLIF(NULLIF(TRIM(circulation_area), 'NA'), '') AS circulation_area,
        CAST(TRY_CAST(NULLIF(UPPER(TRIM(total_premium)), 'NA') AS DOUBLE) AS DECIMAL(18, 4)) AS total_premium,
        CAST(TRY_CAST(NULLIF(UPPER(TRIM(liability_premium)), 'NA') AS DOUBLE) AS DECIMAL(18, 4)) AS liability_premium,
        CAST(TRY_CAST(NULLIF(UPPER(TRIM(property_damage_premium)), 'NA') AS DOUBLE) AS DECIMAL(18, 4)) AS property_damage_premium,
        CAST(TRY_CAST(NULLIF(UPPER(TRIM(theft_premium)), 'NA') AS DOUBLE) AS DECIMAL(18, 4)) AS theft_premium,
        CAST(TRY_CAST(NULLIF(UPPER(TRIM(fire_premium)), 'NA') AS DOUBLE) AS DECIMAL(18, 4)) AS fire_premium,
        CAST(TRY_CAST(NULLIF(UPPER(TRIM(glass_premium)), 'NA') AS DOUBLE) AS DECIMAL(18, 4)) AS glass_premium,
        CAST(TRY_CAST(NULLIF(UPPER(TRIM(legal_protection_premium)), 'NA') AS DOUBLE) AS DECIMAL(18, 4)) AS legal_protection_premium,
        CAST(TRY_CAST(NULLIF(UPPER(TRIM(occupants_premium)), 'NA') AS DOUBLE) AS DECIMAL(18, 4)) AS occupants_premium,
        TRY_CAST(NULLIF(UPPER(TRIM(total_claims)), 'NA') AS INTEGER) AS total_claims,
        TRY_CAST(NULLIF(UPPER(TRIM(liability_claims)), 'NA') AS INTEGER) AS liability_claims,
        TRY_CAST(NULLIF(UPPER(TRIM(property_claims)), 'NA') AS INTEGER) AS property_claims,
        TRY_CAST(NULLIF(UPPER(TRIM(theft_claims)), 'NA') AS INTEGER) AS theft_claims,
        TRY_CAST(NULLIF(UPPER(TRIM(fire_claims)), 'NA') AS INTEGER) AS fire_claims,
        TRY_CAST(NULLIF(UPPER(TRIM(glass_claims)), 'NA') AS INTEGER) AS glass_claims,
        CAST(ROUND(TRY_CAST(NULLIF(UPPER(TRIM(total_incurred)), 'NA') AS DOUBLE), 4) AS DECIMAL(18, 4)) AS total_incurred,
        CAST(ROUND(TRY_CAST(NULLIF(UPPER(TRIM(liability_incurred)), 'NA') AS DOUBLE), 4) AS DECIMAL(18, 4)) AS liability_incurred,
        CAST(ROUND(TRY_CAST(NULLIF(UPPER(TRIM(property_incurred)), 'NA') AS DOUBLE), 4) AS DECIMAL(18, 4)) AS property_incurred,
        CAST(ROUND(TRY_CAST(NULLIF(UPPER(TRIM(theft_incurred)), 'NA') AS DOUBLE), 4) AS DECIMAL(18, 4)) AS theft_incurred,
        CAST(ROUND(TRY_CAST(NULLIF(UPPER(TRIM(fire_incurred)), 'NA') AS DOUBLE), 4) AS DECIMAL(18, 4)) AS fire_incurred,
        CAST(ROUND(TRY_CAST(NULLIF(UPPER(TRIM(glass_incurred)), 'NA') AS DOUBLE), 4) AS DECIMAL(18, 4)) AS glass_incurred,
        CAST(TRY_CAST(NULLIF(UPPER(TRIM(total_exposure)), 'NA') AS DOUBLE) AS DECIMAL(18, 6)) AS total_exposure,
        CAST(TRY_CAST(NULLIF(UPPER(TRIM(liability_exposure)), 'NA') AS DOUBLE) AS DECIMAL(18, 6)) AS liability_exposure,
        ROW_NUMBER() OVER (
            PARTITION BY TRY_CAST(TRIM(insured_id) AS BIGINT), TRY_CAST(TRIM(year) AS SMALLINT)
            ORDER BY TRY_CAST(NULLIF(UPPER(TRIM(total_premium)), 'NA') AS DOUBLE) DESC NULLS LAST
        ) AS row_rank
    FROM raw.motor_insurance_portfolio
    WHERE TRY_CAST(TRIM(insured_id) AS BIGINT) IS NOT NULL
      AND TRY_CAST(TRIM(year) AS SMALLINT) IS NOT NULL
      AND NULLIF(TRIM(policy_type), '') IS NOT NULL
      AND NULLIF(TRIM(business_type), '') IS NOT NULL
)
SELECT
    insured_id,
    year,
    policy_type,
    policy_status,
    business_type,
    payment_frequency,
    bonus_score,
    driver_age,
    vehicle_age,
    age_driving_licence,
    fuel_type,
    vehicle_value,
    seats,
    power_to_weight_ratio,
    vehicle_brand,
    municipality_type,
    circulation_area,
    total_premium,
    liability_premium,
    property_damage_premium,
    theft_premium,
    fire_premium,
    glass_premium,
    legal_protection_premium,
    occupants_premium,
    COALESCE(total_claims, 0) AS total_claims,
    COALESCE(liability_claims, 0) AS liability_claims,
    COALESCE(property_claims, 0) AS property_claims,
    COALESCE(theft_claims, 0) AS theft_claims,
    COALESCE(fire_claims, 0) AS fire_claims,
    COALESCE(glass_claims, 0) AS glass_claims,
    GREATEST(COALESCE(total_incurred, 0), 0) AS total_incurred,
    GREATEST(COALESCE(liability_incurred, 0), 0) AS liability_incurred,
    GREATEST(COALESCE(property_incurred, 0), 0) AS property_incurred,
    GREATEST(COALESCE(theft_incurred, 0), 0) AS theft_incurred,
    GREATEST(COALESCE(fire_incurred, 0), 0) AS fire_incurred,
    GREATEST(COALESCE(glass_incurred, 0), 0) AS glass_incurred,
    total_exposure,
    liability_exposure
FROM cleaned
WHERE row_rank = 1
  AND total_premium > 0
  AND total_exposure > 0;

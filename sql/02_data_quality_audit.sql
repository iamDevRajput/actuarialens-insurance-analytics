-- ============================================================
-- ActuariaLens - Motor Insurance Portfolio Analytics
-- 02 - Data Quality Audit (RAW Layer)
-- Checks completeness, NA coding, scientific notation residuals,
-- duplicates, and actuarial business-rule integrity.
-- ============================================================

SELECT
    COUNT(*) AS total_raw_rows,
    COUNT(DISTINCT insured_id) AS distinct_insured_ids,
    SUM(CASE WHEN NULLIF(TRIM(insured_id), '') IS NULL THEN 1 ELSE 0 END) AS missing_insured_id,
    SUM(CASE WHEN NULLIF(TRIM(year), '') IS NULL THEN 1 ELSE 0 END) AS missing_year,
    SUM(CASE WHEN UPPER(TRIM(vehicle_age)) = 'NA' OR NULLIF(TRIM(vehicle_age), '') IS NULL THEN 1 ELSE 0 END) AS na_or_missing_vehicle_age,
    SUM(CASE WHEN UPPER(TRIM(age_driving_licence)) = 'NA' OR NULLIF(TRIM(age_driving_licence), '') IS NULL THEN 1 ELSE 0 END) AS na_or_missing_licence_age,
    SUM(CASE WHEN UPPER(TRIM(vehicle_value)) = 'NA' OR NULLIF(TRIM(vehicle_value), '') IS NULL THEN 1 ELSE 0 END) AS na_or_missing_vehicle_value,
    SUM(CASE WHEN (LOWER(TRIM(total_incurred)) LIKE '%e-%' OR LOWER(TRIM(total_incurred)) LIKE '%e+%') AND TRY_CAST(total_incurred AS DOUBLE) IS NOT NULL THEN 1 ELSE 0 END) AS scientific_notation_incurred,
    SUM(CASE WHEN TRY_CAST(driver_age AS INTEGER) < 16 OR TRY_CAST(driver_age AS INTEGER) > 100 THEN 1 ELSE 0 END) AS invalid_driver_age,
    SUM(CASE WHEN TRY_CAST(total_premium AS DOUBLE) <= 0 THEN 1 ELSE 0 END) AS non_positive_premium,
    SUM(CASE WHEN TRY_CAST(total_exposure AS DOUBLE) <= 0 THEN 1 ELSE 0 END) AS non_positive_exposure,
    SUM(CASE WHEN TRY_CAST(total_claims AS DOUBLE) < 0 THEN 1 ELSE 0 END) AS negative_claims,
    SUM(CASE WHEN TRY_CAST(total_incurred AS DOUBLE) < 0 THEN 1 ELSE 0 END) AS negative_incurred
FROM raw.motor_insurance_portfolio;

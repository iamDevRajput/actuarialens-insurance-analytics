-- ============================================================
-- ActuariaLens - Motor Insurance Portfolio Analytics
-- 01 - Schema Creation & Raw Layer Table Definition (DuckDB / ANSI SQL)
-- ============================================================

CREATE SCHEMA IF NOT EXISTS raw;
CREATE SCHEMA IF NOT EXISTS staging;
CREATE SCHEMA IF NOT EXISTS analytics;

DROP TABLE IF EXISTS raw.motor_insurance_portfolio;

CREATE TABLE raw.motor_insurance_portfolio (
    insured_id                  VARCHAR,
    year                        VARCHAR,
    policy_type                 VARCHAR,
    policy_status               VARCHAR,
    business_type               VARCHAR,
    payment_frequency           VARCHAR,
    bonus_score                 VARCHAR,
    driver_age                  VARCHAR,
    vehicle_age                 VARCHAR,
    age_driving_licence         VARCHAR,
    fuel_type                   VARCHAR,
    vehicle_value               VARCHAR,
    seats                       VARCHAR,
    power_to_weight_ratio       VARCHAR,
    vehicle_brand               VARCHAR,
    municipality_type           VARCHAR,
    circulation_area            VARCHAR,
    total_premium               VARCHAR,
    liability_premium           VARCHAR,
    property_damage_premium     VARCHAR,
    theft_premium               VARCHAR,
    fire_premium                VARCHAR,
    glass_premium               VARCHAR,
    legal_protection_premium    VARCHAR,
    occupants_premium           VARCHAR,
    total_claims                VARCHAR,
    liability_claims            VARCHAR,
    property_claims             VARCHAR,
    theft_claims                VARCHAR,
    fire_claims                 VARCHAR,
    glass_claims                VARCHAR,
    total_incurred              VARCHAR,
    liability_incurred          VARCHAR,
    property_incurred           VARCHAR,
    theft_incurred              VARCHAR,
    fire_incurred               VARCHAR,
    glass_incurred              VARCHAR,
    total_exposure              VARCHAR,
    liability_exposure          VARCHAR
);

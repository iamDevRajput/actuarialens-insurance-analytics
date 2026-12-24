from __future__ import annotations

from fastapi.testclient import TestClient


def test_health_endpoint(api_client: TestClient):
    res = api_client.get("/api/v1/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["staging_rows"] == 4000


def test_overview_and_risk_matrix_endpoints(api_client: TestClient):
    ov = api_client.get("/api/v1/portfolio/overview?year=2024")
    assert ov.status_code == 200
    data = ov.json()
    assert data["kpis"]["total_policy_records"] > 0
    assert len(data["policy_type_breakdown"]) == 5

    rm = api_client.get("/api/v1/portfolio/risk-matrix?year=2024&policy_type=COMP_N")
    assert rm.status_code == 200
    rm_data = rm.json()
    assert len(rm_data["vehicle_business_heatmap"]) > 0
    assert len(rm_data["driver_age_breakdown"]) > 0


def test_segments_and_csv_export(api_client: TestClient):
    res = api_client.get("/api/v1/portfolio/segments?year=2024&min_records=5")
    assert res.status_code == 200
    assert res.json()["total_matching_segments"] > 0

    csv_res = api_client.get("/api/v1/portfolio/export?year=2024&policy_type=CC")
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert "policy_type,business_type" in csv_res.text


def test_simulator_endpoint_validation_and_execution(api_client: TestClient):
    res = api_client.post(
        "/api/v1/simulator/reprice",
        json={
            "base_year": 2024,
            "expense_ratio_pct": 24.0,
            "levers": [
                {
                    "policy_type": "comp_n",
                    "rate_change_pct": 20.0,
                    "frequency_change_pct": -10.0,
                    "severity_change_pct": 0.0,
                    "exposure_growth_pct": 0.0,
                }
            ],
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["projected_loss_ratio_pct"] < body["baseline_loss_ratio_pct"]

    bad_year = api_client.post(
        "/api/v1/simulator/reprice",
        json={
            "base_year": 2099,
            "expense_ratio_pct": 24.0,
            "levers": [{"policy_type": "CC", "rate_change_pct": 5.0}],
        },
    )
    assert bad_year.status_code == 404


def test_upload_custom_csv_and_reset_benchmark(api_client: TestClient):
    csv_payload = (
        "insured_id,year,policy_type,business_type,vehicle_age,driver_age,total_premium,total_claims,total_incurred,total_exposure\n"
        "101,2024,CC,P,4,38,500,1,300,1.0\n"
        "102,2024,COMP_N,NB,12,29,400,2,900,1.0\n"
    )
    up = api_client.post(
        "/api/v1/portfolio/upload",
        files={"file": ("custom_book.csv", csv_payload.encode("utf-8"), "text/csv")},
    )
    assert up.status_code == 200
    assert up.json()["staging_rows"] == 2
    assert up.json()["dataset_source"] == "upload:custom_book.csv"

    # Reject non-CSV upload
    bad = api_client.post(
        "/api/v1/portfolio/upload",
        files={"file": ("notes.txt", b"hello", "text/plain")},
    )
    assert bad.status_code == 400

    # Reset back to benchmark
    rst = api_client.post("/api/v1/portfolio/reset")
    assert rst.status_code == 200
    assert rst.json()["staging_rows"] == 4000
    assert rst.json()["dataset_source"] == "benchmark"

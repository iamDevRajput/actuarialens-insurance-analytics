from __future__ import annotations

import tempfile
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, File, HTTPException, Query, UploadFile
from fastapi.responses import PlainTextResponse

from app.config import settings
from app.data.generator import validate_csv_headers
from app.db.warehouse import warehouse
from app.schemas.portfolio import (
    DataQualityResponse,
    OverviewResponse,
    RiskMatrixResponse,
    SegmentsResponse,
)
from app.services.analytics import (
    export_segments_csv,
    get_overview,
    get_risk_matrix,
    get_segments,
)

router = APIRouter(prefix="/portfolio", tags=["Portfolio Analytics"])


@router.get("/overview", response_model=OverviewResponse)
def read_portfolio_overview(
    year: Optional[int] = Query(default=None, ge=2000, le=2100),
    policy_type: Optional[str] = Query(default=None),
    business_type: Optional[str] = Query(default=None),
) -> OverviewResponse:
    """Return executive portfolio KPIs, yearly trend, and dimensional breakdowns."""
    return get_overview(
        db=warehouse,
        year=year,
        policy_type=policy_type,
        business_type=business_type,
    )


@router.get("/risk-matrix", response_model=RiskMatrixResponse)
def read_risk_matrix(
    year: int = Query(default=2024, ge=2000, le=2100),
    policy_type: Optional[str] = Query(default=None),
) -> RiskMatrixResponse:
    """Return frequency-severity scatter, vehicle-age x business-type heatmap, and driver-age risk."""
    return get_risk_matrix(db=warehouse, year=year, policy_type=policy_type)


@router.get("/segments", response_model=SegmentsResponse)
def read_segments(
    year: Optional[int] = Query(default=2024, ge=2000, le=2100),
    policy_type: Optional[str] = Query(default=None),
    business_type: Optional[str] = Query(default=None),
    vehicle_age_band: Optional[str] = Query(default=None),
    action: Optional[str] = Query(default=None),
    min_records: int = Query(default=1, ge=1, le=100000),
) -> SegmentsResponse:
    """Return multi-dimensional portfolio segments with credibility tiers and management actions."""
    return get_segments(
        db=warehouse,
        year=year,
        policy_type=policy_type,
        business_type=business_type,
        vehicle_age_band=vehicle_age_band,
        action_filter=action,
        min_records=min_records,
    )


@router.get("/export", response_class=PlainTextResponse)
def export_segments(
    year: Optional[int] = Query(default=2024, ge=2000, le=2100),
    policy_type: Optional[str] = Query(default=None),
    business_type: Optional[str] = Query(default=None),
    vehicle_age_band: Optional[str] = Query(default=None),
    action: Optional[str] = Query(default=None),
    min_records: int = Query(default=1, ge=1, le=100000),
) -> PlainTextResponse:
    """Download filtered segment analytics as a CSV attachment."""
    result = get_segments(
        db=warehouse,
        year=year,
        policy_type=policy_type,
        business_type=business_type,
        vehicle_age_band=vehicle_age_band,
        action_filter=action,
        min_records=min_records,
    )
    csv_body = export_segments_csv(result.segments)
    return PlainTextResponse(
        content=csv_body,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=actuarialens_segments.csv"},
    )


@router.get("/data-quality", response_model=DataQualityResponse)
def read_data_quality() -> DataQualityResponse:
    """Return the raw-to-staging data quality audit and reconciliation report."""
    warehouse.initialize_if_needed()
    return DataQualityResponse(**warehouse.get_audit_report())


@router.post("/upload", response_model=DataQualityResponse)
async def upload_portfolio_csv(file: UploadFile = File(...)) -> DataQualityResponse:
    """Validate and ingest a custom motor insurance CSV through the SQL quality pipeline."""
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only .csv files are supported.")

    content = await file.read()
    if len(content) > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail="CSV exceeds maximum 25 MB upload limit.")

    is_valid, _, message_or_delim = validate_csv_headers(content)
    if not is_valid:
        raise HTTPException(status_code=422, detail=message_or_delim)

    with tempfile.NamedTemporaryFile(delete=False, suffix=".csv") as tmp:
        tmp.write(content)
        tmp_path = Path(tmp.name)

    try:
        audit = warehouse.ingest_csv(
            csv_path=tmp_path,
            delimiter=message_or_delim,
            source_label=f"upload:{file.filename}",
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to ingest CSV into analytical warehouse: {exc}") from exc
    finally:
        tmp_path.unlink(missing_ok=True)

    return DataQualityResponse(**audit)


@router.post("/reset", response_model=DataQualityResponse)
def reset_to_benchmark() -> DataQualityResponse:
    """Restore the built-in 2022-2024 benchmark motor insurance portfolio."""
    audit = warehouse.load_benchmark_dataset()
    return DataQualityResponse(**audit)

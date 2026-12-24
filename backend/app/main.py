from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Dict

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes.portfolio import router as portfolio_router
from app.api.routes.simulator import router as simulator_router
from app.config import settings
from app.db.warehouse import warehouse


@asynccontextmanager
async def lifespan(_: FastAPI):
    warehouse.initialize_if_needed()
    yield
    warehouse.close()


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "End-to-end motor insurance portfolio analytics, DuckDB SQL data-quality pipeline, "
        "credibility scoring, and underwriting rate-adequacy simulation API."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(_: Request, exc: Exception) -> JSONResponse:
    return JSONResponse(
        status_code=500,
        content={"detail": f"Internal analytical engine error: {exc}"},
    )


@app.get(f"{settings.api_v1_prefix}/health", tags=["System"])
def health_check() -> Dict[str, object]:
    """Verify API and DuckDB analytical warehouse readiness."""
    audit = warehouse.get_audit_report()
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
        "dataset_source": audit.get("dataset_source", "benchmark"),
        "staging_rows": audit.get("staging_rows", 0),
    }


app.include_router(portfolio_router, prefix=settings.api_v1_prefix)
app.include_router(simulator_router, prefix=settings.api_v1_prefix)

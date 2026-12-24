from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.db.warehouse import warehouse
from app.schemas.portfolio import SimulationRequest, SimulationResponse
from app.services.simulator import run_repricing_simulation

router = APIRouter(prefix="/simulator", tags=["Underwriting Simulator"])


@router.post("/reprice", response_model=SimulationResponse)
def simulate_repricing(payload: SimulationRequest) -> SimulationResponse:
    """Run an underwriting rate-adequacy and claims frequency/severity simulation."""
    try:
        return run_repricing_simulation(payload, db=warehouse)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.db.warehouse import InsuranceWarehouse, warehouse
from app.main import app


@pytest.fixture()
def isolated_warehouse(tmp_path: Path) -> InsuranceWarehouse:
    db_file = tmp_path / "test_actuarialens.duckdb"
    test_db = InsuranceWarehouse(db_path=str(db_file), row_count=4000)
    test_db.initialize_if_needed()
    yield test_db
    test_db.close()


@pytest.fixture()
def api_client(tmp_path: Path) -> TestClient:
    # Point global warehouse to a clean temp database for fast, isolated integration tests
    db_file = tmp_path / "api_test.duckdb"
    warehouse.close()
    warehouse.db_path = db_file
    warehouse.default_csv_path = tmp_path / "benchmark.csv"
    warehouse.row_count = 4000
    warehouse._last_audit = {}
    warehouse.initialize_if_needed()

    with TestClient(app) as client:
        yield client

    warehouse.close()

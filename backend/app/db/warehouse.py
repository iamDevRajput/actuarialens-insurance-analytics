from __future__ import annotations

import threading
from pathlib import Path
from typing import Any, Dict, List, Optional

import duckdb

from app.config import BASE_DIR, settings
from app.data.generator import RAW_COLUMNS, generate_portfolio_csv


SQL_DIR = BASE_DIR.parent / "sql"


class InsuranceWarehouse:
    """Thread-safe DuckDB analytical warehouse executing the raw -> staging -> analytics pipeline."""

    def __init__(self, db_path: Optional[str] = None, row_count: Optional[int] = None) -> None:
        self.db_path = Path(db_path or settings.duckdb_path)
        self.row_count = row_count or settings.portfolio_row_count
        self.default_csv_path = self.db_path.parent / "portfolio_benchmark.csv"
        self._lock = threading.RLock()
        self._conn: Optional[duckdb.DuckDBPyConnection] = None
        self._last_audit: Dict[str, Any] = {}
        self._dataset_source: str = "benchmark"

    def connect(self) -> duckdb.DuckDBPyConnection:
        with self._lock:
            if self._conn is None:
                self.db_path.parent.mkdir(parents=True, exist_ok=True)
                self._conn = duckdb.connect(str(self.db_path))
            return self._conn

    def close(self) -> None:
        with self._lock:
            if self._conn is not None:
                self._conn.close()
                self._conn = None

    def initialize_if_needed(self) -> Dict[str, Any]:
        """Bootstrap benchmark dataset and run SQL pipeline if warehouse is empty."""
        with self._lock:
            conn = self.connect()
            existing = conn.execute(
                """
                SELECT COUNT(*)
                FROM information_schema.tables
                WHERE table_schema = 'analytics' AND table_name = 'vw_policy_type_performance'
                """
            ).fetchone()[0]

            if existing == 0:
                return self.load_benchmark_dataset()

            # Ensure audit snapshot is populated on warm restart
            if not self._last_audit:
                self._last_audit = self._compute_audit_snapshot(conn)
            return self._last_audit

    def load_benchmark_dataset(self) -> Dict[str, Any]:
        """Generate (if missing) and ingest the deterministic 2022-2024 benchmark dataset."""
        with self._lock:
            if not self.default_csv_path.exists():
                generate_portfolio_csv(self.default_csv_path, row_count=self.row_count)
            self._dataset_source = "benchmark"
            return self.ingest_csv(self.default_csv_path, delimiter=";", source_label="benchmark")

    def ingest_csv(
        self,
        csv_path: Path,
        delimiter: str = ";",
        source_label: str = "custom_upload",
    ) -> Dict[str, Any]:
        """Execute 01_schema -> raw load -> 02_audit -> 03_staging -> 05_views."""
        with self._lock:
            conn = self.connect()
            self._dataset_source = source_label

            # 1. Create schemas and raw table
            schema_sql = (SQL_DIR / "01_schema_and_raw_load.sql").read_text(encoding="utf-8")
            conn.execute(schema_sql)

            # 2. Load CSV into a temp relation as VARCHAR and align to RAW_COLUMNS
            safe_path = str(csv_path).replace("'", "''")
            safe_delim = delimiter.replace("'", "''")
            conn.execute(
                f"""
                CREATE OR REPLACE TEMP TABLE temp_csv_import AS
                SELECT * FROM read_csv(
                    '{safe_path}',
                    delim='{safe_delim}',
                    header=true,
                    all_varchar=true,
                    quote='"',
                    ignore_errors=false
                )
                """
            )
            imported_cols = {
                row[0].strip()
                for row in conn.execute("DESCRIBE temp_csv_import").fetchall()
            }
            select_exprs = [
                f'"{col}"' if col in imported_cols else f"NULL::VARCHAR AS {col}"
                for col in RAW_COLUMNS
            ]
            conn.execute(
                f"INSERT INTO raw.motor_insurance_portfolio SELECT {', '.join(select_exprs)} FROM temp_csv_import"
            )
            conn.execute("DROP TABLE IF EXISTS temp_csv_import")

            # 3. Execute staging cleaning & analytics views
            staging_sql = (SQL_DIR / "03_staging_cleaning.sql").read_text(encoding="utf-8")
            conn.execute(staging_sql)

            views_sql = (SQL_DIR / "05_analytics_views.sql").read_text(encoding="utf-8")
            conn.execute(views_sql)

            self._last_audit = self._compute_audit_snapshot(conn)
            return self._last_audit

    def _compute_audit_snapshot(self, conn: duckdb.DuckDBPyConnection) -> Dict[str, Any]:
        """Run 02_data_quality_audit.sql and reconcile raw vs. staging layers."""
        audit_sql = (SQL_DIR / "02_data_quality_audit.sql").read_text(encoding="utf-8")
        raw_row = conn.execute(audit_sql).fetchone()

        staging_stats = conn.execute(
            """
            SELECT
                COUNT(*) AS staging_rows,
                COUNT(DISTINCT insured_id) AS staging_distinct_insureds,
                SUM(CASE WHEN vehicle_age IS NULL THEN 1 ELSE 0 END) AS null_vehicle_age,
                SUM(CASE WHEN age_driving_licence IS NULL THEN 1 ELSE 0 END) AS null_licence_age,
                SUM(CASE WHEN vehicle_value IS NULL THEN 1 ELSE 0 END) AS null_vehicle_value
            FROM staging.motor_insurance_portfolio
            """
        ).fetchone()

        raw_rows = int(raw_row[0] or 0)
        staging_rows = int(staging_stats[0] or 0)

        return {
            "dataset_source": self._dataset_source,
            "raw_rows": raw_rows,
            "staging_rows": staging_rows,
            "rows_filtered_or_deduped": max(0, raw_rows - staging_rows),
            "raw_distinct_insureds": int(raw_row[1] or 0),
            "staging_distinct_insureds": int(staging_stats[1] or 0),
            "checks": [
                {
                    "check_name": "Missing Insured ID",
                    "layer": "raw",
                    "issues_detected": int(raw_row[2] or 0),
                    "resolution": "Rows with null insured_id excluded in staging",
                    "status": "passed" if int(raw_row[2] or 0) == 0 else "remediated",
                },
                {
                    "check_name": "Missing Policy Year",
                    "layer": "raw",
                    "issues_detected": int(raw_row[3] or 0),
                    "resolution": "Rows with null year excluded in staging",
                    "status": "passed" if int(raw_row[3] or 0) == 0 else "remediated",
                },
                {
                    "check_name": "Vehicle Age 'NA' / Blank Values",
                    "layer": "raw -> staging",
                    "issues_detected": int(raw_row[4] or 0),
                    "resolution": f"Standardized to SQL NULL ({int(staging_stats[2] or 0)} in staging)",
                    "status": "remediated" if int(raw_row[4] or 0) > 0 else "passed",
                },
                {
                    "check_name": "Driving Licence Age 'NA' / Blank",
                    "layer": "raw -> staging",
                    "issues_detected": int(raw_row[5] or 0),
                    "resolution": f"Standardized to SQL NULL ({int(staging_stats[3] or 0)} in staging)",
                    "status": "remediated" if int(raw_row[5] or 0) > 0 else "passed",
                },
                {
                    "check_name": "Vehicle Value 'NA' / Blank",
                    "layer": "raw -> staging",
                    "issues_detected": int(raw_row[6] or 0),
                    "resolution": f"Standardized to SQL NULL ({int(staging_stats[4] or 0)} in staging)",
                    "status": "remediated" if int(raw_row[6] or 0) > 0 else "passed",
                },
                {
                    "check_name": "Scientific Notation Incurred Residuals",
                    "layer": "raw -> staging",
                    "issues_detected": int(raw_row[7] or 0),
                    "resolution": "Parsed via DOUBLE cast and rounded to DECIMAL(18,4)",
                    "status": "remediated" if int(raw_row[7] or 0) > 0 else "passed",
                },
                {
                    "check_name": "Duplicate (insured_id, year) Keys",
                    "layer": "staging",
                    "issues_detected": max(0, raw_rows - staging_rows),
                    "resolution": "Deduplicated via ROW_NUMBER() keeping highest-premium record",
                    "status": "remediated" if raw_rows > staging_rows else "passed",
                },
                {
                    "check_name": "Driver Age Range (<16 or >100)",
                    "layer": "raw",
                    "issues_detected": int(raw_row[8] or 0),
                    "resolution": "Validated within actuarial driver bounds",
                    "status": "warning" if int(raw_row[8] or 0) > 0 else "passed",
                },
                {
                    "check_name": "Non-Positive Premium or Exposure",
                    "layer": "raw -> staging",
                    "issues_detected": int(raw_row[9] or 0) + int(raw_row[10] or 0),
                    "resolution": "Filtered out non-positive exposure/premium rows",
                    "status": "remediated" if (int(raw_row[9] or 0) + int(raw_row[10] or 0)) > 0 else "passed",
                },
                {
                    "check_name": "Negative Claims or Incurred",
                    "layer": "raw -> staging",
                    "issues_detected": int(raw_row[11] or 0) + int(raw_row[12] or 0),
                    "resolution": "Clamped incurred amounts to >= 0 in staging",
                    "status": "remediated" if (int(raw_row[11] or 0) + int(raw_row[12] or 0)) > 0 else "passed",
                },
            ],
        }

    def query(self, sql: str, params: Optional[List[Any]] = None) -> List[tuple]:
        with self._lock:
            conn = self.connect()
            if params:
                return conn.execute(sql, params).fetchall()
            return conn.execute(sql).fetchall()

    def query_dicts(self, sql: str, params: Optional[List[Any]] = None) -> List[Dict[str, Any]]:
        with self._lock:
            conn = self.connect()
            cursor = conn.execute(sql, params) if params else conn.execute(sql)
            cols = [desc[0] for desc in cursor.description]
            return [dict(zip(cols, row)) for row in cursor.fetchall()]

    def get_audit_report(self) -> Dict[str, Any]:
        with self._lock:
            if not self._last_audit:
                self.initialize_if_needed()
            return self._last_audit


warehouse = InsuranceWarehouse()

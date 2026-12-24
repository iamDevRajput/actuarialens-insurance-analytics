from __future__ import annotations

from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Application settings loaded from environment variables or defaults."""

    app_name: str = "ActuariaLens Insurance Portfolio Analytics"
    app_version: str = "1.0.0"
    app_env: str = "development"
    api_v1_prefix: str = "/api/v1"
    portfolio_row_count: int = 60000
    duckdb_path: str = str(BASE_DIR / "data" / "actuarialens.duckdb")
    cors_origins: str = "http://localhost:5173,http://localhost:4173,http://localhost:3000"
    max_upload_bytes: int = 25 * 1024 * 1024  # 25 MB CSV limit

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR.parent / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


settings = Settings()

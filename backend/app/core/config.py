from pathlib import Path
from typing import Union
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]  # backend/
ROOT_DIR = BASE_DIR.parent  # workspace root ~/Applications/Swiggy
DEFAULT_DB_PATH = (ROOT_DIR / "database" / "campus_pool.db").resolve()


class Settings(BaseSettings):
    APP_NAME: str = "Campus Pool"
    APP_TAGLINE: str = "Order Together. Save Together."
    ENVIRONMENT: str = "development"  # development | testing | production
    LOG_LEVEL: str = "INFO"
    API_V1_PREFIX: str = "/api/v1"

    INTEGRATION_MODE: str = "hackathon_demo"  # hackathon_demo | swiggy_host

    DATABASE_URL: str = f"sqlite:///{DEFAULT_DB_PATH}"

    # OTP & Rate limiting security settings
    OTP_EXPIRE_MINUTES: int = 180
    OTP_MAX_ATTEMPTS: int = 5
    RATE_LIMIT_ENABLED: bool = True

    # Configurable Free AI Provider Architecture (no paid API required)
    # Supported: auto | groq | gemini | openrouter | openai_compatible | local
    AI_PROVIDER: str = "auto"
    AI_API_KEY: str = ""
    AI_MODEL: str = ""
    AI_API_URL: str = ""

    # Backward-compatible aliases
    LLM_API_URL: str = ""
    LLM_API_KEY: str = ""
    LLM_MODEL: str = ""

    CORS_ORIGINS: Union[list[str], str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
        "http://localhost:5500",
        "http://127.0.0.1:5500",
        "https://bodapati-tharak.github.io",
    ]

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def normalize_database_url(cls, v: str) -> str:
        if isinstance(v, str) and v.startswith("postgres://"):
            return v.replace("postgres://", "postgresql+psycopg://", 1)
        if isinstance(v, str) and v.startswith("postgresql://") and "+psycopg" not in v:
            return v.replace("postgresql://", "postgresql+psycopg://", 1)
        return v

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, v):
        if isinstance(v, str):
            raw = v.strip()
            if raw.startswith("["):
                import json
                return [str(item).strip().rstrip("/") for item in json.loads(raw) if str(item).strip()]
            return [item.strip().rstrip("/") for item in raw.split(",") if item.strip()]
        if isinstance(v, list):
            return [str(item).strip().rstrip("/") for item in v if str(item).strip()]
        return v

    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()

"""
Central application configuration.

Loaded once as a singleton `settings` object. All other modules should
import `settings` from here rather than reading os.environ directly, so
there is one source of truth for configuration.
"""
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Database
    database_url: str = "sqlite:///./fraudshield.db"

    # Auth
    jwt_secret_key: str = "dev-secret-change-me"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60

    # Optional external LLM (scam-text analysis enhancement layer)
    llm_api_key: str = ""
    llm_api_provider: str = "anthropic"

    # App
    app_env: str = "development"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Risk engine
    risk_engine_config_path: str = "./app/engine_config/risk_weights.json"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def llm_enabled(self) -> bool:
        """NLP module checks this to decide real-LLM vs local/mock mode."""
        return bool(self.llm_api_key)


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

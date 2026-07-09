from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    qweather_api_host: str = ""
    qweather_api_key: str = ""
    database_url: str = "sqlite:///data/typhoon.db"
    request_timeout_seconds: float = 8.0

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @property
    def qweather_base_url(self) -> str | None:
        host = self.qweather_api_host.strip().removeprefix("https://").removeprefix("http://").rstrip("/")
        if not host or not self.qweather_api_key:
            return None
        return f"https://{host}"


@lru_cache
def get_settings() -> Settings:
    return Settings()

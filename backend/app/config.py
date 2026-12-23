from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    database_url: str = "mysql+pymysql://root:root123@localhost:3306/deepseek_chat?charset=utf8mb4"
    jwt_secret: str = "change-me-in-env"
    jwt_expire_minutes: int = 60 * 24 * 7

    deepseek_api_key: str = ""
    deepseek_base_url: str = "https://api.deepseek.com"

    tavily_api_key: str = ""

    models_json: str = ""
    cors_origins: str = "*"


@lru_cache
def get_settings() -> Settings:
    return Settings()

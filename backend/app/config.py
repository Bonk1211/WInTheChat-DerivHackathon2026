from pydantic_settings import BaseSettings
from functools import lru_cache
import os
from dotenv import load_dotenv

load_dotenv()


class Settings(BaseSettings):
    gemini_api_key: str = ""
    supabase_url: str = ""
    supabase_key: str = ""
    newsdata_api_key: str = ""
    mcp_server_url: str = "http://localhost:9000"
    backend_port: int = 8000
    mem0_api_key: str = ""  # Mem0 Platform API key — https://app.mem0.ai/dashboard/settings

    class Config:
        env_file = ".env"
        extra = "ignore"


@lru_cache()
def get_settings() -> Settings:
    return Settings()

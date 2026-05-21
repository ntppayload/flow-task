from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    mongodb_uri: str = "mongodb://localhost:27017/taskflow"
    ai_enabled: bool = True
    ai_provider: str = "openrouter"
    openrouter_api_key: str = ""
    openrouter_model: str = "qwen/qwen3.6"
    ollama_url: str = "http://localhost:11434"
    ollama_model: str = "qwen2.5:7b"
    telegram_enabled: bool = False
    telegram_bot_token: str = ""
    seed_data: bool = True
    log_level: str = "debug"
    cors_origins: str = "http://localhost:5173,http://localhost:3000"
    mock_db: bool = False

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",")]

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = False


settings = Settings()

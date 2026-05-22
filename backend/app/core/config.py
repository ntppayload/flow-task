from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    mongodb_uri: str = "mongodb://localhost:27017/taskflow"
    ai_enabled: bool = True
    ai_provider: str = "ollama"
    ollama_url: str = "https://ollama.com/api"
    ollama_model: str = "deepseek-v4-flash:cloud"
    ollama_api_key: str = ""
    ai_timeout: int = 30
    telegram_enabled: bool = False
    telegram_bot_token: str = ""
    seed_data: bool = True
    log_level: str = "debug"
    cors_origins: str = "http://127.0.0.1:5173,http://localhost:5173,http://localhost:3000"
    mock_db: bool = False

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",")]

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = False


settings = Settings()

import json
from typing import Protocol, TypeVar

import httpx
from pydantic import BaseModel, ValidationError

from app.core.config import settings
from app.modules.ai.schemas import AIHealthResponse

T = TypeVar("T", bound=BaseModel)


class AIUnavailableError(Exception):
    pass


class AITimeoutError(Exception):
    pass


class AIValidationError(Exception):
    pass


class AIProvider(Protocol):
    async def chat(self, messages: list[dict[str, str]], response_schema: type[T]) -> T:
        ...

    async def check_health(self) -> AIHealthResponse:
        ...


class OllamaProvider:
    def __init__(self):
        self.api_url = _normalize_ollama_api_url(settings.ollama_url)
        self.model = settings.ollama_model
        self.timeout = settings.ai_timeout

    def _headers(self) -> dict[str, str]:
        headers = {"Content-Type": "application/json"}
        if settings.ollama_api_key:
            headers["Authorization"] = f"Bearer {settings.ollama_api_key}"
        return headers

    async def check_health(self) -> AIHealthResponse:
        if not self.api_url:
            return AIHealthResponse(
                enabled=settings.ai_enabled,
                provider=settings.ai_provider,
                model=self.model,
                available=False,
                message="OLLAMA_URL не задан",
            )

        try:
            async with httpx.AsyncClient(timeout=self.timeout, headers=self._headers()) as client:
                response = await client.get(f"{self.api_url}/tags")
                response.raise_for_status()
        except httpx.TimeoutException as exc:
            raise AITimeoutError("Ollama healthcheck timed out") from exc
        except httpx.HTTPError as exc:
            return AIHealthResponse(
                enabled=settings.ai_enabled,
                provider=settings.ai_provider,
                model=self.model,
                available=False,
                message=f"Ollama недоступен: {exc}",
            )

        payload = response.json()
        models = [item.get("name", "") for item in payload.get("models", []) if item.get("name")]
        is_cloud_model = self.model.endswith(":cloud") or self.model.endswith("-cloud")
        model_in_tags = self.model in models
        return AIHealthResponse(
            enabled=settings.ai_enabled,
            provider=settings.ai_provider,
            model=self.model,
            available=model_in_tags or is_cloud_model,
            message=_health_message(self.model, model_in_tags, is_cloud_model),
            models=models,
        )

    async def chat(self, messages: list[dict[str, str]], response_schema: type[T]) -> T:
        if not self.api_url:
            raise AIUnavailableError("OLLAMA_URL не задан")

        last_error = ""
        for attempt in range(2):
            request_messages = messages
            if attempt == 1:
                request_messages = [
                    *messages,
                    {
                        "role": "user",
                        "content": (
                            "Предыдущий ответ не прошел строгую JSON/Pydantic-валидацию. "
                            f"Ошибка: {last_error}. Верни только валидный JSON по схеме."
                        ),
                    },
                ]

            try:
                payload = {
                    "model": self.model,
                    "messages": request_messages,
                    "format": "json",
                    "stream": False,
                }
                async with httpx.AsyncClient(timeout=self.timeout, headers=self._headers()) as client:
                    response = await client.post(f"{self.api_url}/chat", json=payload)
                    response.raise_for_status()
            except httpx.TimeoutException as exc:
                raise AITimeoutError("Ollama request timed out") from exc
            except httpx.HTTPError as exc:
                raise AIUnavailableError(f"Ollama request failed: {exc}") from exc

            content = response.json().get("message", {}).get("content", "")
            try:
                return response_schema.model_validate(_load_json(content))
            except (json.JSONDecodeError, ValidationError, TypeError, ValueError) as exc:
                last_error = str(exc)

        raise AIValidationError(last_error or "AI response validation failed")


def _load_json(content: str) -> dict:
    text = content.strip()
    if text.startswith("```"):
        text = text.removeprefix("```json").removeprefix("```").removesuffix("```").strip()
    return json.loads(text)


def _normalize_ollama_api_url(url: str) -> str:
    base_url = url.rstrip("/")
    if not base_url:
        return ""
    if base_url.endswith("/api"):
        return base_url
    return f"{base_url}/api"


def _health_message(model: str, model_in_tags: bool, is_cloud_model: bool) -> str:
    if model_in_tags:
        return "Модель доступна"
    if is_cloud_model:
        return (
            f"Cloud-модель {model} не пришла в /api/tags, но Ollama API доступен. "
            "Фактическая доступность будет проверена при запросе к /api/chat."
        )
    return "Модель не найдена в /api/tags"


def get_provider() -> AIProvider:
    if settings.ai_provider != "ollama":
        raise AIUnavailableError(f"Unsupported AI_PROVIDER: {settings.ai_provider}")
    return OllamaProvider()

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.core.config import settings

router = APIRouter(prefix="/api/ai", tags=["ai"])


class AnalyzeRisksRequest(BaseModel):
    department_id: str | None = None
    period: str | None = None


class GenerateReportRequest(BaseModel):
    department_id: str | None = None
    period: str = "week"


class ExtractTaskRequest(BaseModel):
    text: str


class ChatRequest(BaseModel):
    message: str
    context: str | None = None


def _placeholder(message: str) -> dict:
    return {
        "status": "stub",
        "module": "AI-помощник",
        "message": message,
        "note": "Реальный AI-провайдер не подключен в MVP. Endpoint сохранен для демонстрации будущего сценария.",
    }


@router.post("/analyze-risks")
async def analyze_risks(data: AnalyzeRisksRequest | None = None):
    if not settings.ai_enabled:
        raise HTTPException(status_code=503, detail="AI is disabled")
    return {
        **_placeholder("Анализ рисков пока работает как заглушка."),
        "items": [],
        "summary": "AI-модуль в разработке. В финальной версии здесь будут задачи с риском просрочки, перегруз сотрудников и управленческие подсказки.",
    }


@router.post("/generate-report")
async def generate_report(data: GenerateReportRequest):
    if not settings.ai_enabled:
        raise HTTPException(status_code=503, detail="AI is disabled")
    return {
        **_placeholder("Генерация отчета пока работает как заглушка."),
        "completed": [],
        "in_progress": [],
        "risks": [],
        "recommendations": ["Подключить локальный или корпоративно разрешенный AI-провайдер после MVP."],
        "summary_text": f"AI-сводка за период '{data.period}' пока недоступна: endpoint сохранен как демонстрационная заглушка.",
    }


@router.post("/extract-task")
async def extract_task(data: ExtractTaskRequest):
    if not settings.ai_enabled:
        raise HTTPException(status_code=503, detail="AI is disabled")
    return {
        **_placeholder("Создание задачи из текста пока работает как заглушка."),
        "title": data.text[:50],
        "assignee_name": None,
        "department_name": None,
        "deadline": None,
        "priority": None,
        "period": None,
    }


@router.post("/chat")
async def chat(data: ChatRequest):
    if not settings.ai_enabled:
        raise HTTPException(status_code=503, detail="AI is disabled")
    return {
        **_placeholder("Чат по задачам пока работает как заглушка."),
        "response": "AI-помощник пока не подключен к модели. Для MVP сохранены интерфейс и API-контракт без передачи корпоративных данных во внешние сервисы.",
    }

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


@router.post("/analyze-risks")
async def analyze_risks(data: AnalyzeRisksRequest | None = None):
    if not settings.ai_enabled:
        raise HTTPException(status_code=503, detail="AI is disabled")
    return {
        "items": [],
        "summary": "AI-модуль не подключён. Настройте OPENROUTER_API_KEY в .env",
    }


@router.post("/generate-report")
async def generate_report(data: GenerateReportRequest):
    if not settings.ai_enabled:
        raise HTTPException(status_code=503, detail="AI is disabled")
    return {
        "completed": [],
        "in_progress": [],
        "risks": [],
        "recommendations": ["Настройте AI-провайдер для генерации отчётов"],
        "summary_text": "AI-модуль не подключён.",
    }


@router.post("/extract-task")
async def extract_task(data: ExtractTaskRequest):
    if not settings.ai_enabled:
        raise HTTPException(status_code=503, detail="AI is disabled")
    return {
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
        "response": "AI-модуль не подключён. Настройте OPENROUTER_API_KEY в .env",
    }

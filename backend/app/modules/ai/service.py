from typing import TypeVar

from fastapi import HTTPException
from pydantic import BaseModel

from app.core.config import settings
from app.modules.ai.context import build_ai_context
from app.modules.ai.prompts import SCENARIOS, build_messages
from app.modules.ai.provider import (
    AIProvider,
    AITimeoutError,
    AIUnavailableError,
    AIValidationError,
    get_provider,
)
from app.modules.ai.schemas import (
    AIHealthResponse,
    AnalyzeRisksResponse,
    ChatResponse,
    ExtractTaskResponse,
    ManagerTipsResponse,
    ReportResponse,
    TeamSummaryResponse,
    WeeklyReportResponse,
    WorkloadAnalysisResponse,
)

T = TypeVar("T", bound=BaseModel)


async def check_ai_health() -> AIHealthResponse:
    _ensure_enabled()
    try:
        provider = get_provider()
        return await provider.check_health()
    except AITimeoutError as exc:
        raise HTTPException(status_code=504, detail="AI provider timeout") from exc
    except AIUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


async def run_generate_report(x_demo_user_id: str | None, department_id: str | None, period: str) -> ReportResponse:
    context = await build_ai_context(x_demo_user_id, department_id=department_id, period=period)
    return await _run(
        "generate-report",
        context,
        ReportResponse,
        ReportResponse(department_id=department_id, period=period),
    )


async def run_analyze_risks(x_demo_user_id: str | None, department_id: str | None) -> AnalyzeRisksResponse:
    context = await build_ai_context(x_demo_user_id, department_id=department_id)
    return await _run(
        "analyze-risks",
        context,
        AnalyzeRisksResponse,
        AnalyzeRisksResponse(department_id=department_id),
    )


async def run_team_summary(x_demo_user_id: str | None, team_id: str | None) -> TeamSummaryResponse:
    context = await build_ai_context(x_demo_user_id, team_id=team_id)
    return await _run("team-summary", context, TeamSummaryResponse, TeamSummaryResponse(team_id=team_id))


async def run_manager_tips(x_demo_user_id: str | None, department_id: str | None) -> ManagerTipsResponse:
    context = await build_ai_context(x_demo_user_id, department_id=department_id)
    return await _run("manager-tips", context, ManagerTipsResponse, ManagerTipsResponse(department_id=department_id))


async def run_workload_analysis(x_demo_user_id: str | None, department_id: str | None) -> WorkloadAnalysisResponse:
    context = await build_ai_context(x_demo_user_id, department_id=department_id)
    return await _run(
        "workload-analysis",
        context,
        WorkloadAnalysisResponse,
        WorkloadAnalysisResponse(department_id=department_id),
    )


async def run_extract_task(x_demo_user_id: str | None, text: str) -> ExtractTaskResponse:
    context = await build_ai_context(x_demo_user_id, extra_context=text)
    return await _run("extract-task", context, ExtractTaskResponse, ExtractTaskResponse(title=text[:80], description=text))


async def run_chat(x_demo_user_id: str | None, message: str, extra_context: str | None) -> ChatResponse:
    context = await build_ai_context(x_demo_user_id, extra_context=extra_context or message)
    context["question"] = message
    return await _run("chat", context, ChatResponse, ChatResponse(response=""))


async def run_weekly_report(x_demo_user_id: str | None, department_id: str | None) -> WeeklyReportResponse:
    context = await build_ai_context(x_demo_user_id, department_id=department_id, period="week")
    return await _run(
        "weekly-report",
        context,
        WeeklyReportResponse,
        WeeklyReportResponse(department_id=department_id),
    )


async def _run(
    scenario: str,
    context: dict,
    response_model: type[T],
    fallback: T,
) -> T:
    _ensure_enabled()

    try:
        provider = get_provider()
        await _ensure_model_available(provider)
        messages = build_messages(scenario, context, response_model, SCENARIOS[scenario])
        return await provider.chat(messages, response_model)
    except AIValidationError as exc:
        data = fallback.model_dump()
        data["status"] = "fallback"
        data["error"] = f"AI вернул невалидный JSON или структуру: {exc}"
        return response_model.model_validate(data)
    except AITimeoutError as exc:
        raise HTTPException(status_code=504, detail="AI provider timeout") from exc
    except AIUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


async def _ensure_model_available(provider: AIProvider):
    health = await provider.check_health()
    if not health.available:
        raise HTTPException(status_code=503, detail=health.message)


def _ensure_enabled():
    if not settings.ai_enabled:
        raise HTTPException(status_code=503, detail="AI is disabled")

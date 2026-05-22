from fastapi import APIRouter, Header

from app.modules.ai.schemas import (
    ChatRequest,
    DepartmentPeriodRequest,
    DepartmentRequest,
    ExtractTaskRequest,
    TeamSummaryRequest,
)
from app.modules.ai.service import (
    check_ai_health,
    run_analyze_risks,
    run_chat,
    run_extract_task,
    run_generate_report,
    run_manager_tips,
    run_team_summary,
    run_weekly_report,
    run_workload_analysis,
)

router = APIRouter(prefix="/api/ai", tags=["ai"])


@router.get("/health")
async def health():
    return await check_ai_health()


@router.post("/generate-report")
async def generate_report(data: DepartmentPeriodRequest, x_demo_user_id: str | None = Header(None)):
    return await run_generate_report(x_demo_user_id, data.department_id, data.period)


@router.post("/analyze-risks")
async def analyze_risks(data: DepartmentRequest | None = None, x_demo_user_id: str | None = Header(None)):
    payload = data or DepartmentRequest()
    return await run_analyze_risks(x_demo_user_id, payload.department_id)


@router.post("/team-summary")
async def team_summary(data: TeamSummaryRequest, x_demo_user_id: str | None = Header(None)):
    return await run_team_summary(x_demo_user_id, data.team_id)


@router.post("/manager-tips")
async def manager_tips(data: DepartmentRequest, x_demo_user_id: str | None = Header(None)):
    return await run_manager_tips(x_demo_user_id, data.department_id)


@router.post("/workload-analysis")
async def workload_analysis(data: DepartmentRequest, x_demo_user_id: str | None = Header(None)):
    return await run_workload_analysis(x_demo_user_id, data.department_id)


@router.post("/extract-task")
async def extract_task(data: ExtractTaskRequest, x_demo_user_id: str | None = Header(None)):
    return await run_extract_task(x_demo_user_id, data.text)


@router.post("/chat")
async def chat(data: ChatRequest, x_demo_user_id: str | None = Header(None)):
    return await run_chat(x_demo_user_id, data.message, data.context)


@router.post("/weekly-report")
async def weekly_report(data: DepartmentRequest, x_demo_user_id: str | None = Header(None)):
    return await run_weekly_report(x_demo_user_id, data.department_id)

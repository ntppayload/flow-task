from typing import Any, Literal

from pydantic import BaseModel, Field


AIStatus = Literal["ok", "fallback"]
Period = Literal["week", "month", "quarter", "year"]
RiskLevel = Literal["low", "medium", "high", "critical"]


class AIHealthResponse(BaseModel):
    enabled: bool
    provider: str
    model: str
    available: bool
    message: str
    models: list[str] = Field(default_factory=list)


class AIBaseResponse(BaseModel):
    status: AIStatus = "ok"
    error: str | None = None


class DepartmentPeriodRequest(BaseModel):
    department_id: str | None = None
    period: Period = "week"


class DepartmentRequest(BaseModel):
    department_id: str | None = None


class TeamSummaryRequest(BaseModel):
    team_id: str | None = None


class ExtractTaskRequest(BaseModel):
    text: str = Field(min_length=3)


class ChatRequest(BaseModel):
    message: str = Field(min_length=2)
    context: str | None = None


class TaskRef(BaseModel):
    id: str
    title: str
    reason: str | None = None


class RiskItem(BaseModel):
    task_id: str
    title: str
    risk_level: RiskLevel
    reason: str
    recommended_action: str


class ReportResponse(AIBaseResponse):
    department_id: str | None = None
    period: Period = "week"
    summary_text: str = ""
    completed: list[TaskRef] = Field(default_factory=list)
    in_progress: list[TaskRef] = Field(default_factory=list)
    risks: list[RiskItem] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)


class AnalyzeRisksResponse(AIBaseResponse):
    department_id: str | None = None
    summary: str = ""
    risks: list[RiskItem] = Field(default_factory=list)
    overdue_tasks: list[TaskRef] = Field(default_factory=list)
    attention_tasks: list[TaskRef] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)


class TeamSummaryResponse(AIBaseResponse):
    team_id: str | None = None
    summary: str = ""
    metrics: dict[str, int] = Field(default_factory=dict)
    highlights: list[str] = Field(default_factory=list)
    blockers: list[str] = Field(default_factory=list)
    next_steps: list[str] = Field(default_factory=list)


class ManagerTipsResponse(AIBaseResponse):
    department_id: str | None = None
    tips: list[str] = Field(default_factory=list)
    focus_tasks: list[TaskRef] = Field(default_factory=list)
    delegation_notes: list[str] = Field(default_factory=list)


class WorkloadEmployee(BaseModel):
    user_id: str
    name: str
    active_tasks: int = 0
    overdue_tasks: int = 0
    risk_level: RiskLevel = "low"
    reason: str = ""


class WorkloadAnalysisResponse(AIBaseResponse):
    department_id: str | None = None
    summary: str = ""
    employees: list[WorkloadEmployee] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)


class ExtractTaskResponse(AIBaseResponse):
    title: str = ""
    description: str = ""
    priority: Literal["low", "medium", "high", "critical"] = "medium"
    period: Period = "week"
    deadline: str | None = None
    suggested_assignee: dict[str, str] | None = None
    suggested_department: dict[str, str] | None = None
    checklist: list[str] = Field(default_factory=list)
    confidence: float = 0


class ChatResponse(AIBaseResponse):
    response: str = ""
    referenced_tasks: list[TaskRef] = Field(default_factory=list)
    follow_up_questions: list[str] = Field(default_factory=list)


class WeeklyReportResponse(AIBaseResponse):
    department_id: str | None = None
    summary_text: str = ""
    achievements: list[str] = Field(default_factory=list)
    risks: list[RiskItem] = Field(default_factory=list)
    next_week_focus: list[str] = Field(default_factory=list)
    recommendations: list[str] = Field(default_factory=list)


AIContext = dict[str, Any]

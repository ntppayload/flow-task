from datetime import datetime
from typing import Literal

from beanie import Document
from pydantic import Field


class Task(Document):
    title: str
    description: str = ""
    assignee_id: str
    department_id: str
    parent_task_id: str | None = None
    period: Literal["year", "quarter", "month", "week"] = "week"
    deadline: str | None = None
    priority: Literal["low", "medium", "high", "critical"] = "medium"
    status: Literal["new", "in_progress", "in_review", "done", "overdue"] = "new"
    created_by: str
    created_at: str = Field(default_factory=lambda: datetime.now().isoformat())
    updated_at: str = Field(default_factory=lambda: datetime.now().isoformat())
    history: list[dict] = Field(default_factory=list)

    class Settings:
        name = "tasks"
        indexes = ["assignee_id", "department_id", "status", "period", "priority"]

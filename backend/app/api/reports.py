import csv
from io import StringIO

from fastapi import APIRouter, Header, Query
from fastapi.responses import Response

from app.api.tasks import _can_read, _get_user_by_id, _matches_deadline, _matches_search, _task_to_dict
from app.core.config import settings
from app.core.mock_db import mock_db
from app.modules.tasks.models import Task as TaskDoc

router = APIRouter(prefix="/api/reports", tags=["reports"])


async def _filtered_tasks(
    x_demo_user_id: str | None,
    q: str | None = None,
    department: str | None = None,
    assignee: str | None = None,
    status: str | None = None,
    period: str | None = None,
    priority: str | None = None,
    deadline_from: str | None = None,
    deadline_to: str | None = None,
) -> list[dict]:
    current_user = await _get_user_by_id(x_demo_user_id)
    if settings.mock_db:
        tasks = await mock_db.find_all("tasks")
    else:
        tasks = [_task_to_dict(task) for task in await TaskDoc.find_all().to_list()]
    return [
        task for task in tasks
        if _can_read(current_user, task)
        and (not department or task.get("department_id") == department)
        and (not assignee or task.get("assignee_id") == assignee)
        and (not status or task.get("status") == status)
        and (not period or task.get("period") == period)
        and (not priority or task.get("priority") == priority)
        and _matches_deadline(task, deadline_from, deadline_to)
        and _matches_search(task, q)
    ]


def _csv_response(filename: str, rows: list[dict], fieldnames: list[str]) -> Response:
    output = StringIO()
    writer = csv.DictWriter(output, fieldnames=fieldnames)
    writer.writeheader()
    writer.writerows([{key: row.get(key, "") for key in fieldnames} for row in rows])
    return Response(
        content=output.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/tasks.csv")
async def export_tasks(
    q: str | None = Query(None),
    department: str | None = Query(None),
    assignee: str | None = Query(None),
    status: str | None = Query(None),
    period: str | None = Query(None),
    priority: str | None = Query(None),
    deadline_from: str | None = Query(None),
    deadline_to: str | None = Query(None),
    x_demo_user_id: str | None = Header(None),
):
    tasks = await _filtered_tasks(
        x_demo_user_id, q, department, assignee, status, period, priority, deadline_from, deadline_to
    )
    return _csv_response(
        "tasks.csv",
        tasks,
        ["id", "title", "assignee_id", "department_id", "status", "priority", "period", "deadline", "created_at", "updated_at"],
    )


@router.get("/summary.csv")
async def export_summary(x_demo_user_id: str | None = Header(None)):
    tasks = await _filtered_tasks(x_demo_user_id)
    statuses = {}
    departments = {}
    for task in tasks:
        statuses[task.get("status", "unknown")] = statuses.get(task.get("status", "unknown"), 0) + 1
        departments[task.get("department_id", "unknown")] = departments.get(task.get("department_id", "unknown"), 0) + 1
    rows = [{"metric": "total", "key": "all", "value": len(tasks)}]
    rows.extend({"metric": "status", "key": key, "value": value} for key, value in statuses.items())
    rows.extend({"metric": "department", "key": key, "value": value} for key, value in departments.items())
    return _csv_response("summary.csv", rows, ["metric", "key", "value"])

from fastapi import APIRouter, Header, Query

from app.api.tasks import _can_read, _get_user_by_id, _task_to_dict
from app.core.config import settings
from app.core.mock_db import mock_db
from app.modules.tasks.models import Task as TaskDoc

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


async def _visible_tasks(x_demo_user_id: str | None) -> list[dict]:
    current_user = await _get_user_by_id(x_demo_user_id)
    if settings.mock_db:
        tasks = await mock_db.find_all("tasks")
        return [task for task in tasks if _can_read(current_user, task)]
    tasks = await TaskDoc.find_all().to_list()
    return [item for item in (_task_to_dict(task) for task in tasks) if _can_read(current_user, item)]


@router.get("/summary")
async def get_summary(x_demo_user_id: str | None = Header(None)):
    tasks = await _visible_tasks(x_demo_user_id)
    by_status = {}
    by_department = {}
    for task in tasks:
        status = task.get("status", "unknown")
        by_status[status] = by_status.get(status, 0) + 1
        dept = task.get("department_id", "unknown")
        by_department[dept] = by_department.get(dept, 0) + 1
    return {"total": len(tasks), "by_status": by_status, "by_department": by_department}


@router.get("/overdue")
async def get_overdue(x_demo_user_id: str | None = Header(None)):
    tasks = [task for task in await _visible_tasks(x_demo_user_id) if task.get("status") == "overdue"]
    return {"overdue": tasks, "count": len(tasks)}


@router.get("/workload")
async def get_workload(x_demo_user_id: str | None = Header(None)):
    by_assignee = {}
    for task in await _visible_tasks(x_demo_user_id):
        assignee = task.get("assignee_id", "unassigned")
        by_assignee[assignee] = by_assignee.get(assignee, 0) + 1
    return {"workload": by_assignee}


@router.get("/plan-fulfillment")
async def get_plan_fulfillment(x_demo_user_id: str | None = Header(None)):
    by_period = {}
    for task in await _visible_tasks(x_demo_user_id):
        period = task.get("period", "unknown")
        if period not in by_period:
            by_period[period] = {"total": 0, "done": 0}
        by_period[period]["total"] += 1
        if task.get("status") == "done":
            by_period[period]["done"] += 1
    return {"by_period": by_period}


@router.get("/hierarchy")
async def get_hierarchy(
    period: str | None = Query(None),
    x_demo_user_id: str | None = Header(None),
):
    tasks = await _visible_tasks(x_demo_user_id)
    if period:
        tasks = [task for task in tasks if task.get("period") == period]

    task_map = {task["id"]: {**task, "children": []} for task in tasks}
    roots = []
    for task in task_map.values():
        parent_id = task.get("parent_task_id")
        if parent_id and parent_id in task_map:
            task_map[parent_id]["children"].append(task)
        else:
            roots.append(task)
    return roots

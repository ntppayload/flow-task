from fastapi import APIRouter, Query

from app.core.config import settings
from app.core.mock_db import mock_db
from app.modules.tasks.models import Task as TaskDoc

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/summary")
async def get_summary():
    if settings.mock_db:
        tasks = await mock_db.find_all("tasks")
        by_status = {}
        by_department = {}
        for task in tasks:
            status = task.get("status", "unknown")
            by_status[status] = by_status.get(status, 0) + 1
            dept = task.get("department_id", "unknown")
            by_department[dept] = by_department.get(dept, 0) + 1
        return {"total": len(tasks), "by_status": by_status, "by_department": by_department}

    tasks = await TaskDoc.find_all().to_list()
    by_status = {}
    by_department = {}
    for task in tasks:
        by_status[task.status] = by_status.get(task.status, 0) + 1
        by_department[task.department_id] = by_department.get(task.department_id, 0) + 1
    return {"total": len(tasks), "by_status": by_status, "by_department": by_department}


@router.get("/overdue")
async def get_overdue():
    if settings.mock_db:
        tasks = await mock_db.find_all("tasks", {"status": "overdue"})
        return {"overdue": tasks, "count": len(tasks)}

    tasks = await TaskDoc.find(TaskDoc.status == "overdue").to_list()
    return {"overdue": [
        {
            "id": str(t.id), "title": t.title, "status": t.status,
            "priority": t.priority, "deadline": t.deadline,
            "assignee_id": t.assignee_id, "department_id": t.department_id,
        } for t in tasks
    ], "count": len(tasks)}


@router.get("/workload")
async def get_workload():
    if settings.mock_db:
        tasks = await mock_db.find_all("tasks")
        by_assignee = {}
        for task in tasks:
            assignee = task.get("assignee_id", "unassigned")
            by_assignee[assignee] = by_assignee.get(assignee, 0) + 1
        return {"workload": by_assignee}

    tasks = await TaskDoc.find_all().to_list()
    by_assignee = {}
    for task in tasks:
        by_assignee[task.assignee_id] = by_assignee.get(task.assignee_id, 0) + 1
    return {"workload": by_assignee}


@router.get("/plan-fulfillment")
async def get_plan_fulfillment():
    if settings.mock_db:
        tasks = await mock_db.find_all("tasks")
        by_period = {}
        for task in tasks:
            period = task.get("period", "unknown")
            if period not in by_period:
                by_period[period] = {"total": 0, "done": 0}
            by_period[period]["total"] += 1
            if task.get("status") == "done":
                by_period[period]["done"] += 1
        return {"by_period": by_period}

    tasks = await TaskDoc.find_all().to_list()
    by_period = {}
    for task in tasks:
        if task.period not in by_period:
            by_period[task.period] = {"total": 0, "done": 0}
        by_period[task.period]["total"] += 1
        if task.status == "done":
            by_period[task.period]["done"] += 1
    return {"by_period": by_period}


@router.get("/hierarchy")
async def get_hierarchy(period: str | None = Query(None)):
    if settings.mock_db:
        tasks = await mock_db.find_all("tasks")
        if period:
            tasks = [t for t in tasks if t.get("period") == period]
        task_map = {t["id"]: {**t, "children": []} for t in tasks}
        roots = []
        for task_id, task in task_map.items():
            parent_id = task.get("parent_task_id")
            if parent_id and parent_id in task_map:
                task_map[parent_id]["children"].append(task)
            else:
                roots.append(task)
        return roots

    tasks = await TaskDoc.find_all().to_list()
    if period:
        tasks = [t for t in tasks if t.period == period]

    task_map = {}
    for t in tasks:
        task_map[str(t.id)] = {
            "id": str(t.id), "title": t.title, "status": t.status,
            "priority": t.priority, "period": t.period, "deadline": t.deadline,
            "parent_task_id": t.parent_task_id, "children": [],
        }

    roots = []
    for task_id, task in task_map.items():
        parent_id = task["parent_task_id"]
        if parent_id and parent_id in task_map:
            task_map[parent_id]["children"].append(task)
        else:
            roots.append(task)
    return roots

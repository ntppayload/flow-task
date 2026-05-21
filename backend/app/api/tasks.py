from datetime import datetime
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from typing import Literal

from bson import ObjectId
from bson.errors import InvalidId

from app.core.config import settings
from app.core.mock_db import mock_db
from app.core.event_bus import event_bus
from app.modules.tasks.models import Task as TaskDoc


async def _get_task_by_id(task_id: str):
    try:
        return await TaskDoc.get(ObjectId(task_id))
    except (InvalidId, ValueError):
        return None

router = APIRouter(prefix="/api/tasks", tags=["tasks"])


class TaskCreate(BaseModel):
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


class TaskUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    assignee_id: str | None = None
    department_id: str | None = None
    parent_task_id: str | None = None
    period: Literal["year", "quarter", "month", "week"] | None = None
    deadline: str | None = None
    priority: Literal["low", "medium", "high", "critical"] | None = None
    status: Literal["new", "in_progress", "in_review", "done", "overdue"] | None = None


def _task_to_dict(task: TaskDoc) -> dict:
    return {
        "id": str(task.id),
        "title": task.title,
        "description": task.description,
        "assignee_id": task.assignee_id,
        "department_id": task.department_id,
        "parent_task_id": task.parent_task_id,
        "period": task.period,
        "deadline": task.deadline,
        "priority": task.priority,
        "status": task.status,
        "created_by": task.created_by,
        "created_at": task.created_at,
        "updated_at": task.updated_at,
        "history": task.history,
    }


def _add_history_entry(task: dict, user_id: str, action: str, old_value: str | None, new_value: str | None):
    entry = {
        "user_id": user_id,
        "action": action,
        "timestamp": datetime.now().isoformat(),
        "old_value": old_value,
        "new_value": new_value,
    }
    task.setdefault("history", []).append(entry)


async def _check_overdue_task(task: TaskDoc) -> bool:
    if task.deadline and task.status not in ("done", "overdue"):
        try:
            deadline = datetime.fromisoformat(task.deadline)
            if datetime.now() > deadline:
                task.status = "overdue"
                task.updated_at = datetime.now().isoformat()
                _add_history_entry(task.__dict__, "system", "status_changed", task.status, "overdue")
                return True
        except (ValueError, TypeError):
            pass
    return False


async def _check_overdue_mock(task: dict) -> bool:
    if task.get("deadline") and task.get("status") not in ("done", "overdue"):
        deadline = datetime.fromisoformat(task["deadline"])
        if datetime.now() > deadline:
            old_status = task.get("status")
            task["status"] = "overdue"
            task["updated_at"] = datetime.now().isoformat()
            _add_history_entry(task, "system", "status_changed", old_status, "overdue")
            return True
    return False


@router.get("")
async def list_tasks(
    department: str | None = Query(None),
    assignee: str | None = Query(None),
    status: str | None = Query(None),
    period: str | None = Query(None),
    priority: str | None = Query(None),
    deadline_from: str | None = Query(None),
    deadline_to: str | None = Query(None),
    user_id: str | None = Query(None),
    role: str | None = Query(None),
):
    if settings.mock_db:
        filters = {}
        if department:
            filters["department_id"] = department
        if assignee:
            filters["assignee_id"] = assignee
        if status:
            filters["status"] = status
        if period:
            filters["period"] = period
        if priority:
            filters["priority"] = priority

        if role == "employee" and user_id:
            filters["assignee_id"] = user_id
        elif role == "team_lead" and user_id:
            user = await mock_db.find_one("users", user_id)
            if user and user.get("department_id"):
                filters["department_id"] = user["department_id"]

        tasks = await mock_db.find_all("tasks", filters if filters else None)

        if deadline_from or deadline_to:
            filtered = []
            for task in tasks:
                dl = task.get("deadline")
                if not dl:
                    continue
                if deadline_from and dl < deadline_from:
                    continue
                if deadline_to and dl > deadline_to:
                    continue
                filtered.append(task)
            tasks = filtered

        for task in tasks:
            await _check_overdue_mock(task)

        return tasks

    query = TaskDoc.find_all()

    if role == "employee" and user_id:
        query = query.find(TaskDoc.assignee_id == user_id)
    elif role == "team_lead" and user_id:
        from app.modules.users.models import User
        from bson import ObjectId
        try:
            user = await User.get(ObjectId(user_id))
        except Exception:
            user = None
        if user and user.department_id:
            query = query.find(TaskDoc.department_id == user.department_id)

    if department:
        query = query.find(TaskDoc.department_id == department)
    if assignee:
        query = query.find(TaskDoc.assignee_id == assignee)
    if status:
        query = query.find(TaskDoc.status == status)
    if period:
        query = query.find(TaskDoc.period == period)
    if priority:
        query = query.find(TaskDoc.priority == priority)

    tasks = await query.to_list()

    if deadline_from or deadline_to:
        filtered = []
        for task in tasks:
            dl = task.deadline
            if not dl:
                continue
            if deadline_from and dl < deadline_from:
                continue
            if deadline_to and dl > deadline_to:
                continue
            filtered.append(task)
        tasks = filtered

    for task in tasks:
        await _check_overdue_task(task)

    return [_task_to_dict(t) for t in tasks]


@router.get("/{task_id}")
async def get_task(task_id: str):
    if settings.mock_db:
        task = await mock_db.find_one("tasks", task_id)
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")
        await _check_overdue_mock(task)
        return task
    task = await _get_task_by_id(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    await _check_overdue_task(task)
    return _task_to_dict(task)


@router.post("", status_code=201)
async def create_task(data: TaskCreate):
    if settings.mock_db:
        doc = await mock_db.insert_one("tasks", {
            **data.model_dump(),
            "history": [],
            "created_at": datetime.now().isoformat(),
            "updated_at": datetime.now().isoformat(),
        })
        await event_bus.publish("task.created", {
            "task_id": doc["id"],
            "title": doc["title"],
            "assignee_id": doc["assignee_id"],
            "department_id": doc["department_id"],
            "created_by": doc["created_by"],
        })
        return doc

    task = TaskDoc(**data.model_dump(), history=[])
    await task.insert()

    await event_bus.publish("task.created", {
        "task_id": str(task.id),
        "title": task.title,
        "assignee_id": task.assignee_id,
        "department_id": task.department_id,
        "created_by": task.created_by,
    })

    return _task_to_dict(task)


@router.put("/{task_id}")
async def update_task(task_id: str, data: TaskUpdate):
    if settings.mock_db:
        task = await mock_db.find_one("tasks", task_id)
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")

        updates = {k: v for k, v in data.model_dump(exclude_unset=True).items() if v is not None}
        updates["updated_at"] = datetime.now().isoformat()

        old_status = task.get("status")
        new_status = updates.get("status")

        if old_status != new_status and new_status:
            _add_history_entry(task, "user", "status_changed", old_status, new_status)

        for field, new_val in updates.items():
            if field in ("updated_at", "history"):
                continue
            old_val = task.get(field)
            if old_val != new_val and field != "status":
                _add_history_entry(task, "user", f"{field}_changed", str(old_val), str(new_val))

        updated = await mock_db.update_one("tasks", task_id, {**updates, "history": task.get("history", [])})

        await event_bus.publish("task.updated", {"task_id": task_id, "updates": updates})
        if old_status != new_status:
            await event_bus.publish("status.changed", {
                "task_id": task_id,
                "old_status": old_status,
                "new_status": new_status,
            })
        return updated

    task = await _get_task_by_id(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    updates = data.model_dump(exclude_unset=True)
    old_status = task.status
    new_status = updates.get("status")

    if old_status != new_status and new_status:
        _add_history_entry(task.__dict__, "user", "status_changed", old_status, new_status)

    for field, new_val in updates.items():
        if new_val is not None:
            old_val = getattr(task, field, None)
            if old_val != new_val and field != "status":
                _add_history_entry(task.__dict__, "user", f"{field}_changed", str(old_val), str(new_val))
            setattr(task, field, new_val)

    task.updated_at = datetime.now().isoformat()
    await task.save()

    await event_bus.publish("task.updated", {"task_id": task_id, "updates": updates})
    if old_status != new_status:
        await event_bus.publish("status.changed", {
            "task_id": task_id,
            "old_status": old_status,
            "new_status": new_status,
        })

    return _task_to_dict(task)


@router.delete("/{task_id}", status_code=204)
async def delete_task(task_id: str):
    if settings.mock_db:
        deleted = await mock_db.delete_one("tasks", task_id)
        if not deleted:
            raise HTTPException(status_code=404, detail="Task not found")
        return
    task = await _get_task_by_id(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    await task.delete()


@router.get("/{task_id}/history")
async def get_task_history(task_id: str):
    if settings.mock_db:
        task = await mock_db.find_one("tasks", task_id)
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")
        return task.get("history", [])
    task = await _get_task_by_id(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task.history or []


@router.post("/check-overdue")
async def check_all_overdue():
    if settings.mock_db:
        tasks = await mock_db.find_all("tasks")
        overdue_count = 0
        for task in tasks:
            if await _check_overdue_mock(task):
                overdue_count += 1
                await event_bus.publish("task.overdue", {
                    "task_id": task["id"],
                    "title": task["title"],
                    "assignee_id": task["assignee_id"],
                    "deadline": task["deadline"],
                })
        return {"checked": len(tasks), "marked_overdue": overdue_count}

    tasks = await TaskDoc.find_all().to_list()
    overdue_count = 0
    for task in tasks:
        if await _check_overdue_task(task):
            overdue_count += 1
            await task.save()
            await event_bus.publish("task.overdue", {
                "task_id": str(task.id),
                "title": task.title,
                "assignee_id": task.assignee_id,
                "deadline": task.deadline,
            })
    return {"checked": len(tasks), "marked_overdue": overdue_count}

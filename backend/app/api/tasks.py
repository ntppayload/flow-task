from datetime import datetime
from typing import Literal

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Header, HTTPException, Query
from pydantic import BaseModel

from app.core.config import settings
from app.core.event_bus import event_bus
from app.core.mock_db import mock_db
from app.modules.tasks.models import Task as TaskDoc
from app.modules.users.models import User

router = APIRouter(prefix="/api/tasks", tags=["tasks"])

TaskStatus = Literal["new", "in_progress", "in_review", "done", "overdue"]
TaskPriority = Literal["low", "medium", "high", "critical"]
TaskPeriod = Literal["year", "quarter", "month", "week"]


class TaskCreate(BaseModel):
    title: str
    description: str = ""
    assignee_id: str
    department_id: str
    parent_task_id: str | None = None
    period: TaskPeriod = "week"
    deadline: str | None = None
    priority: TaskPriority = "medium"
    status: TaskStatus = "new"
    created_by: str | None = None


class TaskUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    assignee_id: str | None = None
    department_id: str | None = None
    parent_task_id: str | None = None
    period: TaskPeriod | None = None
    deadline: str | None = None
    priority: TaskPriority | None = None
    status: TaskStatus | None = None


class CommentCreate(BaseModel):
    text: str


TEAM_LEAD_ASSIGNEE_ERROR = "Руководитель может назначать задачи только сотрудникам своего отдела"


async def _get_task_by_id(task_id: str):
    try:
        return await TaskDoc.get(ObjectId(task_id))
    except (InvalidId, ValueError):
        return None


async def _get_user_by_id(user_id: str | None):
    if not user_id:
        return None
    if settings.mock_db:
        return await mock_db.find_one("users", user_id)
    try:
        return await User.get(ObjectId(user_id))
    except (InvalidId, ValueError):
        return None


def _user_id(user) -> str | None:
    if not user:
        return None
    if isinstance(user, dict):
        return user.get("id")
    return str(user.id)


def _user_role(user) -> str | None:
    return user.get("role") if isinstance(user, dict) else getattr(user, "role", None)


def _user_department(user) -> str | None:
    return user.get("department_id") if isinstance(user, dict) else getattr(user, "department_id", None)


def _same_department(left: str | None, right: str | None) -> bool:
    return bool(left and right and str(left) == str(right))


async def _is_user_in_department(user_id: str, department_id: str | None) -> bool:
    assignee = await _get_user_by_id(user_id)
    return _same_department(_user_department(assignee), department_id)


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
        "history": task.history or [],
    }


def _history_entry(user_id: str, action: str, old_value: str | None = None, new_value: str | None = None) -> dict:
    return {
        "user_id": user_id,
        "action": action,
        "timestamp": datetime.now().isoformat(),
        "old_value": old_value,
        "new_value": new_value,
    }


def _append_history(task: dict, user_id: str, action: str, old_value: str | None = None, new_value: str | None = None):
    task.setdefault("history", []).append(_history_entry(user_id, action, old_value, new_value))


def _can_read(user, task: dict) -> bool:
    if not user:
        return True
    role = _user_role(user)
    if role == "admin":
        return True
    if role == "team_lead":
        return _same_department(task.get("department_id"), _user_department(user))
    return task.get("assignee_id") == _user_id(user)


def _can_create(user) -> bool:
    if not user:
        return True
    role = _user_role(user)
    return role in ("admin", "team_lead")


def _can_delete(user, task: dict) -> bool:
    if not user:
        return True
    role = _user_role(user)
    if role == "admin":
        return True
    return role == "team_lead" and _same_department(task.get("department_id"), _user_department(user))


async def _allowed_updates(user, task: dict, updates: dict) -> dict:
    if not user:
        return updates
    role = _user_role(user)
    if role == "admin":
        return updates
    if role == "team_lead" and _same_department(task.get("department_id"), _user_department(user)):
        if "assignee_id" in updates and not await _is_user_in_department(updates["assignee_id"], _user_department(user)):
            raise HTTPException(status_code=403, detail=TEAM_LEAD_ASSIGNEE_ERROR)
        if "department_id" in updates and not _same_department(updates["department_id"], _user_department(user)):
            updates = {**updates, "department_id": _user_department(user)}
        return updates
    if task.get("assignee_id") == _user_id(user):
        allowed = {"status"}
        return {key: value for key, value in updates.items() if key in allowed}
    return {}


def _matches_search(task: dict, q: str | None) -> bool:
    if not q:
        return True
    needle = q.lower()
    return needle in task.get("title", "").lower() or needle in task.get("description", "").lower()


def _matches_deadline(task: dict, deadline_from: str | None, deadline_to: str | None) -> bool:
    deadline = task.get("deadline")
    if not deadline and (deadline_from or deadline_to):
        return False
    if deadline_from and deadline < deadline_from:
        return False
    if deadline_to and deadline > deadline_to:
        return False
    return True


async def _check_overdue_dict(task: dict) -> bool:
    if task.get("deadline") and task.get("status") not in ("done", "overdue"):
        try:
            deadline = datetime.fromisoformat(task["deadline"])
        except (ValueError, TypeError):
            return False
        if datetime.now() > deadline:
            old_status = task.get("status")
            task["status"] = "overdue"
            task["updated_at"] = datetime.now().isoformat()
            _append_history(task, "system", "status_changed", old_status, "overdue")
            return True
    return False


async def _check_overdue_doc(task: TaskDoc) -> bool:
    doc = _task_to_dict(task)
    changed = await _check_overdue_dict(doc)
    if changed:
        task.status = doc["status"]
        task.updated_at = doc["updated_at"]
        task.history = doc["history"]
    return changed


@router.get("")
async def list_tasks(
    q: str | None = Query(None),
    department: str | None = Query(None),
    assignee: str | None = Query(None),
    status: str | None = Query(None),
    period: str | None = Query(None),
    priority: str | None = Query(None),
    deadline_from: str | None = Query(None),
    deadline_to: str | None = Query(None),
    user_id: str | None = Query(None),
    role: str | None = Query(None),
    x_demo_user_id: str | None = Header(None),
):
    current_user = await _get_user_by_id(x_demo_user_id or user_id)

    if settings.mock_db:
        tasks = await mock_db.find_all("tasks")
        for task in tasks:
            await _check_overdue_dict(task)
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

    query = TaskDoc.find_all()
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
    result = []
    for task in tasks:
        if await _check_overdue_doc(task):
            await task.save()
        item = _task_to_dict(task)
        if (
            _can_read(current_user, item)
            and _matches_deadline(item, deadline_from, deadline_to)
            and _matches_search(item, q)
        ):
            result.append(item)
    return result


@router.get("/{task_id}")
async def get_task(task_id: str, x_demo_user_id: str | None = Header(None)):
    current_user = await _get_user_by_id(x_demo_user_id)
    if settings.mock_db:
        task = await mock_db.find_one("tasks", task_id)
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")
        await _check_overdue_dict(task)
        if not _can_read(current_user, task):
            raise HTTPException(status_code=403, detail="Not enough permissions")
        return task

    task = await _get_task_by_id(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if await _check_overdue_doc(task):
        await task.save()
    item = _task_to_dict(task)
    if not _can_read(current_user, item):
        raise HTTPException(status_code=403, detail="Not enough permissions")
    return item


@router.post("", status_code=201)
async def create_task(data: TaskCreate, x_demo_user_id: str | None = Header(None)):
    current_user = await _get_user_by_id(x_demo_user_id)
    if not _can_create(current_user):
        raise HTTPException(status_code=403, detail="Сотрудник не может создавать задачи")

    creator_id = _user_id(current_user) or data.created_by or "system"
    payload = {**data.model_dump(), "created_by": creator_id}
    if _user_role(current_user) == "team_lead":
        lead_department = _user_department(current_user)
        if not await _is_user_in_department(data.assignee_id, lead_department):
            raise HTTPException(status_code=403, detail=TEAM_LEAD_ASSIGNEE_ERROR)
        payload["department_id"] = lead_department

    if settings.mock_db:
        doc = await mock_db.insert_one("tasks", {
            **payload,
            "history": [_history_entry(creator_id, "created", None, data.title)],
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

    task = TaskDoc(**payload, history=[_history_entry(creator_id, "created", None, data.title)])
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
async def update_task(task_id: str, data: TaskUpdate, x_demo_user_id: str | None = Header(None)):
    current_user = await _get_user_by_id(x_demo_user_id)
    actor_id = _user_id(current_user) or "user"

    if settings.mock_db:
        task = await mock_db.find_one("tasks", task_id)
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")
        updates = await _allowed_updates(current_user, task, data.model_dump(exclude_unset=True))
        if not updates:
            raise HTTPException(status_code=403, detail="Not enough permissions")

        old_status = task.get("status")
        for field, new_value in updates.items():
            old_value = task.get(field)
            if old_value != new_value:
                _append_history(task, actor_id, "status_changed" if field == "status" else f"{field}_changed", str(old_value), str(new_value))

        updates["updated_at"] = datetime.now().isoformat()
        updated = await mock_db.update_one("tasks", task_id, {**updates, "history": task.get("history", [])})

        await event_bus.publish("task.updated", {"task_id": task_id, "updates": updates})
        if old_status != updates.get("status") and updates.get("status"):
            await event_bus.publish("status.changed", {
                "task_id": task_id,
                "old_status": old_status,
                "new_status": updates["status"],
            })
        return updated

    task = await _get_task_by_id(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    item = _task_to_dict(task)
    updates = await _allowed_updates(current_user, item, data.model_dump(exclude_unset=True))
    if not updates:
        raise HTTPException(status_code=403, detail="Not enough permissions")

    old_status = task.status
    history = task.history or []
    for field, new_value in updates.items():
        old_value = getattr(task, field, None)
        if old_value != new_value:
            history.append(_history_entry(actor_id, "status_changed" if field == "status" else f"{field}_changed", str(old_value), str(new_value)))
            setattr(task, field, new_value)
    task.history = history
    task.updated_at = datetime.now().isoformat()
    await task.save()

    await event_bus.publish("task.updated", {"task_id": task_id, "updates": updates})
    if old_status != updates.get("status") and updates.get("status"):
        await event_bus.publish("status.changed", {
            "task_id": task_id,
            "old_status": old_status,
            "new_status": updates["status"],
        })
    return _task_to_dict(task)


@router.delete("/{task_id}", status_code=204)
async def delete_task(task_id: str, x_demo_user_id: str | None = Header(None)):
    current_user = await _get_user_by_id(x_demo_user_id)
    if settings.mock_db:
        task = await mock_db.find_one("tasks", task_id)
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")
        if not _can_delete(current_user, task):
            raise HTTPException(status_code=403, detail="Not enough permissions")
        await mock_db.delete_one("tasks", task_id)
        return

    task = await _get_task_by_id(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if not _can_delete(current_user, _task_to_dict(task)):
        raise HTTPException(status_code=403, detail="Not enough permissions")
    await task.delete()


@router.post("/{task_id}/comments")
async def add_task_comment(task_id: str, data: CommentCreate, x_demo_user_id: str | None = Header(None)):
    current_user = await _get_user_by_id(x_demo_user_id)
    actor_id = _user_id(current_user) or "user"
    text = data.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Comment text is required")

    if settings.mock_db:
        task = await mock_db.find_one("tasks", task_id)
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")
        if not _can_read(current_user, task):
            raise HTTPException(status_code=403, detail="Not enough permissions")
        _append_history(task, actor_id, "comment", None, text)
        task["updated_at"] = datetime.now().isoformat()
        return await mock_db.update_one("tasks", task_id, {"history": task.get("history", []), "updated_at": task["updated_at"]})

    task = await _get_task_by_id(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if not _can_read(current_user, _task_to_dict(task)):
        raise HTTPException(status_code=403, detail="Not enough permissions")
    task.history = (task.history or []) + [_history_entry(actor_id, "comment", None, text)]
    task.updated_at = datetime.now().isoformat()
    await task.save()
    return _task_to_dict(task)


@router.get("/{task_id}/history")
async def get_task_history(task_id: str, x_demo_user_id: str | None = Header(None)):
    current_user = await _get_user_by_id(x_demo_user_id)
    if settings.mock_db:
        task = await mock_db.find_one("tasks", task_id)
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")
        if not _can_read(current_user, task):
            raise HTTPException(status_code=403, detail="Not enough permissions")
        return task.get("history", [])
    task = await _get_task_by_id(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if not _can_read(current_user, _task_to_dict(task)):
        raise HTTPException(status_code=403, detail="Not enough permissions")
    return task.history or []


@router.post("/check-overdue")
async def check_all_overdue():
    if settings.mock_db:
        tasks = await mock_db.find_all("tasks")
        overdue_count = 0
        for task in tasks:
            if await _check_overdue_dict(task):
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
        if await _check_overdue_doc(task):
            overdue_count += 1
            await task.save()
            await event_bus.publish("task.overdue", {
                "task_id": str(task.id),
                "title": task.title,
                "assignee_id": task.assignee_id,
                "deadline": task.deadline,
            })
    return {"checked": len(tasks), "marked_overdue": overdue_count}

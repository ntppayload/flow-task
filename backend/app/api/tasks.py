from datetime import datetime, timedelta
from pathlib import Path
from uuid import uuid4
from typing import Literal

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, File, Header, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel

from app.core.config import settings
from app.core.event_bus import event_bus
from app.core.mock_db import mock_db
from app.modules.tasks.models import Attachment, Notification, Task as TaskDoc
from app.modules.users.models import User

router = APIRouter(prefix="/api/tasks", tags=["tasks"])

TaskStatus = Literal["new", "in_progress", "in_review", "done", "overdue"]
TaskPriority = Literal["low", "medium", "high", "critical"]
TaskPeriod = Literal["year", "quarter", "month", "week"]


class TaskCreate(BaseModel):
    title: str
    description: str = ""
    assignee_id: str
    collaborator_ids: list[str] = []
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
    collaborator_ids: list[str] | None = None
    department_id: str | None = None
    parent_task_id: str | None = None
    period: TaskPeriod | None = None
    deadline: str | None = None
    priority: TaskPriority | None = None
    status: TaskStatus | None = None


class CommentCreate(BaseModel):
    text: str


TEAM_LEAD_ASSIGNEE_ERROR = "Руководитель может назначать задачи только сотрудникам своего отдела"
UPLOAD_DIR = Path(__file__).resolve().parents[2] / "uploads"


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


async def _users_in_department(user_ids: list[str], department_id: str | None) -> bool:
    for user_id in user_ids:
        if not await _is_user_in_department(user_id, department_id):
            return False
    return True


def _task_to_dict(task: TaskDoc) -> dict:
    return {
        "id": str(task.id),
        "title": task.title,
        "description": task.description,
        "assignee_id": task.assignee_id,
        "collaborator_ids": task.collaborator_ids or [],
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


def _normalize_task_dict(task: dict) -> dict:
    task.setdefault("collaborator_ids", [])
    task.setdefault("history", [])
    return task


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
    return task.get("assignee_id") == _user_id(user) or _user_id(user) in (task.get("collaborator_ids") or [])


async def _create_notification(user_id: str | None, title: str, message: str, type_: str = "info", task_id: str | None = None):
    if not user_id:
        return None
    today = datetime.now().date().isoformat()
    if settings.mock_db:
        existing = await mock_db.find_all("notifications", {"user_id": user_id})
        if any(item.get("task_id") == task_id and item.get("type") == type_ and item.get("created_at", "").startswith(today) for item in existing):
            return None
    else:
        existing = await Notification.find(
            Notification.user_id == user_id,
            Notification.task_id == task_id,
            Notification.type == type_,
        ).to_list()
        if any(item.created_at.startswith(today) for item in existing):
            return None
    payload = {
        "user_id": user_id,
        "title": title,
        "message": message,
        "type": type_,
        "task_id": task_id,
        "read": False,
        "created_at": datetime.now().isoformat(),
    }
    if settings.mock_db:
        return await mock_db.insert_one("notifications", payload)
    notification = Notification(**payload)
    await notification.insert()
    return {
        "id": str(notification.id),
        **payload,
    }


async def _notify_task_people(task: dict, title: str, message: str, type_: str = "info"):
    recipients = {task.get("assignee_id"), *(task.get("collaborator_ids") or [])}
    for user_id in recipients:
        await _create_notification(user_id, title, message, type_, task.get("id"))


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
        if "collaborator_ids" in updates and not await _users_in_department(updates["collaborator_ids"], _user_department(user)):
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
            await _notify_task_people(task, "Задача просрочена", task.get("title", "Задача") or "Задача", "overdue")
            return True
    return False


async def _check_deadline_risk(task: dict):
    if task.get("deadline") and task.get("status") not in ("done", "overdue"):
        try:
            deadline = datetime.fromisoformat(task["deadline"])
        except (ValueError, TypeError):
            return
        if datetime.now() <= deadline <= datetime.now() + timedelta(days=2):
            await _notify_task_people(task, "Скоро дедлайн", task.get("title", "Задача") or "Задача", "deadline")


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
            _normalize_task_dict(task)
            await _check_overdue_dict(task)
            await _check_deadline_risk(task)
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
        await _check_deadline_risk(item)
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
        _normalize_task_dict(task)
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
        if not await _users_in_department(data.collaborator_ids, lead_department):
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
        await _notify_task_people(doc, "Новая задача", doc["title"], "assigned")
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
    result = _task_to_dict(task)
    await _notify_task_people(result, "Новая задача", result["title"], "assigned")
    return result


@router.put("/{task_id}")
async def update_task(task_id: str, data: TaskUpdate, x_demo_user_id: str | None = Header(None)):
    current_user = await _get_user_by_id(x_demo_user_id)
    actor_id = _user_id(current_user) or "user"

    if settings.mock_db:
        task = await mock_db.find_one("tasks", task_id)
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")
        _normalize_task_dict(task)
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
            await _notify_task_people(updated, "Статус задачи изменен", updated.get("title", "Задача"), "status")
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
    result = _task_to_dict(task)
    if old_status != updates.get("status") and updates.get("status"):
        await _notify_task_people(result, "Статус задачи изменен", result["title"], "status")
    return result


@router.delete("/{task_id}", status_code=204)
async def delete_task(task_id: str, x_demo_user_id: str | None = Header(None)):
    current_user = await _get_user_by_id(x_demo_user_id)
    if settings.mock_db:
        task = await mock_db.find_one("tasks", task_id)
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")
        _normalize_task_dict(task)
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
        _normalize_task_dict(task)
        if not _can_read(current_user, task):
            raise HTTPException(status_code=403, detail="Not enough permissions")
        _append_history(task, actor_id, "comment", None, text)
        task["updated_at"] = datetime.now().isoformat()
        updated = await mock_db.update_one("tasks", task_id, {"history": task.get("history", []), "updated_at": task["updated_at"]})
        await _notify_task_people(updated, "Новый комментарий", updated.get("title", "Задача"), "comment")
        return updated

    task = await _get_task_by_id(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if not _can_read(current_user, _task_to_dict(task)):
        raise HTTPException(status_code=403, detail="Not enough permissions")
    task.history = (task.history or []) + [_history_entry(actor_id, "comment", None, text)]
    task.updated_at = datetime.now().isoformat()
    await task.save()
    result = _task_to_dict(task)
    await _notify_task_people(result, "Новый комментарий", result["title"], "comment")
    return result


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


def _attachment_to_dict(attachment: Attachment) -> dict:
    return {
        "id": str(attachment.id),
        "task_id": attachment.task_id,
        "filename": attachment.filename,
        "content_type": attachment.content_type,
        "size": attachment.size,
        "uploaded_by": attachment.uploaded_by,
        "storage_path": attachment.storage_path,
        "created_at": attachment.created_at,
    }


async def _get_attachment_by_id(attachment_id: str):
    try:
        return await Attachment.get(ObjectId(attachment_id))
    except (InvalidId, ValueError):
        return None


@router.get("/{task_id}/attachments")
async def list_task_attachments(task_id: str, x_demo_user_id: str | None = Header(None)):
    current_user = await _get_user_by_id(x_demo_user_id)
    task = await mock_db.find_one("tasks", task_id) if settings.mock_db else await _get_task_by_id(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    task_dict = task if isinstance(task, dict) else _task_to_dict(task)
    if not _can_read(current_user, task_dict):
        raise HTTPException(status_code=403, detail="Not enough permissions")

    if settings.mock_db:
        return await mock_db.find_all("attachments", {"task_id": task_id})
    attachments = await Attachment.find(Attachment.task_id == task_id).to_list()
    return [_attachment_to_dict(item) for item in attachments]


@router.post("/{task_id}/attachments", status_code=201)
async def upload_task_attachment(
    task_id: str,
    file: UploadFile = File(...),
    x_demo_user_id: str | None = Header(None),
):
    current_user = await _get_user_by_id(x_demo_user_id)
    actor_id = _user_id(current_user) or "system"
    task = await mock_db.find_one("tasks", task_id) if settings.mock_db else await _get_task_by_id(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    task_dict = task if isinstance(task, dict) else _task_to_dict(task)
    if not _can_read(current_user, task_dict):
        raise HTTPException(status_code=403, detail="Not enough permissions")

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    safe_name = Path(file.filename or "attachment").name
    storage_name = f"{uuid4().hex}_{safe_name}"
    storage_path = UPLOAD_DIR / storage_name
    content = await file.read()
    storage_path.write_bytes(content)
    payload = {
        "task_id": task_id,
        "filename": safe_name,
        "content_type": file.content_type,
        "size": len(content),
        "uploaded_by": actor_id,
        "storage_path": str(storage_path),
        "created_at": datetime.now().isoformat(),
    }

    if settings.mock_db:
        attachment = await mock_db.insert_one("attachments", payload)
    else:
        doc = Attachment(**payload)
        await doc.insert()
        attachment = _attachment_to_dict(doc)

    if settings.mock_db:
        _append_history(task_dict, actor_id, "attachment_added", None, safe_name)
        await mock_db.update_one("tasks", task_id, {"history": task_dict.get("history", []), "updated_at": datetime.now().isoformat()})
    else:
        task.history = (task.history or []) + [_history_entry(actor_id, "attachment_added", None, safe_name)]
        task.updated_at = datetime.now().isoformat()
        await task.save()
    await _notify_task_people(task_dict, "Файл прикреплен", safe_name, "attachment")
    return attachment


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

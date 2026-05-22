from collections import Counter
from datetime import datetime, timedelta

from app.api.tasks import _can_read, _get_user_by_id, _task_to_dict
from app.core.config import settings
from app.core.mock_db import mock_db
from app.modules.tasks.models import Task as TaskDoc
from app.modules.users.models import Department, User


def _doc_to_dict(doc) -> dict:
    if isinstance(doc, dict):
        return doc
    return {**doc.model_dump(), "id": str(doc.id)}


def _user_id(user) -> str | None:
    if not user:
        return None
    return user.get("id") if isinstance(user, dict) else str(user.id)


def _user_role(user) -> str | None:
    return user.get("role") if isinstance(user, dict) else getattr(user, "role", None)


def _user_department(user) -> str | None:
    return user.get("department_id") if isinstance(user, dict) else getattr(user, "department_id", None)


async def build_ai_context(
    x_demo_user_id: str | None,
    department_id: str | None = None,
    team_id: str | None = None,
    period: str | None = None,
    extra_context: str | None = None,
) -> dict:
    current_user = await _get_user_by_id(x_demo_user_id)
    users = await _load_users()
    departments = await _load_departments()
    tasks = await _load_tasks()

    requested_department = department_id or team_id
    visible_tasks = [task for task in tasks if _can_read(current_user, task)]
    if requested_department:
        visible_tasks = [task for task in visible_tasks if task.get("department_id") == requested_department]
    if period:
        visible_tasks = [task for task in visible_tasks if task.get("period") == period]

    visible_user_ids = {task.get("assignee_id") for task in visible_tasks}
    for task in visible_tasks:
        visible_user_ids.update(task.get("collaborator_ids") or [])
    if _user_id(current_user):
        visible_user_ids.add(_user_id(current_user))

    role = _user_role(current_user)
    if role == "admin" and not requested_department:
        scoped_users = users
    elif role == "team_lead":
        scoped_users = [user for user in users if user.get("department_id") == _user_department(current_user)]
    else:
        scoped_users = [user for user in users if user.get("id") in visible_user_ids]

    if requested_department:
        scoped_users = [user for user in scoped_users if user.get("department_id") == requested_department]

    return {
        "current_user": _safe_user(current_user),
        "requested_department_id": requested_department,
        "period": period,
        "extra_context": extra_context,
        "generated_at": datetime.now().isoformat(),
        "tasks": [_safe_task(task) for task in visible_tasks],
        "users": [_safe_user(user) for user in scoped_users],
        "departments": departments,
        "metrics": _task_metrics(visible_tasks, scoped_users),
    }


async def _load_tasks() -> list[dict]:
    if settings.mock_db:
        return [dict(task) for task in await mock_db.find_all("tasks")]
    return [_task_to_dict(task) for task in await TaskDoc.find_all().to_list()]


async def _load_users() -> list[dict]:
    if settings.mock_db:
        return [dict(user) for user in await mock_db.find_all("users")]
    return [_doc_to_dict(user) for user in await User.find_all().to_list()]


async def _load_departments() -> list[dict]:
    if settings.mock_db:
        return [dict(department) for department in await mock_db.find_all("departments")]
    return [_doc_to_dict(department) for department in await Department.find_all().to_list()]


def _safe_user(user) -> dict | None:
    if not user:
        return None
    item = _doc_to_dict(user)
    return {
        "id": item.get("id"),
        "name": item.get("name"),
        "role": item.get("role"),
        "department_id": item.get("department_id"),
    }


def _safe_task(task: dict) -> dict:
    return {
        "id": task.get("id"),
        "title": task.get("title"),
        "description": task.get("description"),
        "assignee_id": task.get("assignee_id"),
        "collaborator_ids": task.get("collaborator_ids") or [],
        "department_id": task.get("department_id"),
        "parent_task_id": task.get("parent_task_id"),
        "period": task.get("period"),
        "deadline": task.get("deadline"),
        "priority": task.get("priority"),
        "status": task.get("status"),
        "updated_at": task.get("updated_at"),
        "history_count": len(task.get("history") or []),
    }


def _task_metrics(tasks: list[dict], users: list[dict]) -> dict:
    now = datetime.now()
    soon = now + timedelta(days=7)
    by_status = Counter(task.get("status", "unknown") for task in tasks)
    by_priority = Counter(task.get("priority", "unknown") for task in tasks)
    workload = Counter(task.get("assignee_id") for task in tasks if task.get("assignee_id"))
    overdue = []
    deadline_soon = []

    for task in tasks:
        deadline = _parse_date(task.get("deadline"))
        if not deadline:
            continue
        if task.get("status") != "done" and deadline < now:
            overdue.append(task.get("id"))
        elif task.get("status") != "done" and deadline <= soon:
            deadline_soon.append(task.get("id"))

    return {
        "total_tasks": len(tasks),
        "users_count": len(users),
        "by_status": dict(by_status),
        "by_priority": dict(by_priority),
        "workload_by_user": dict(workload),
        "overdue_task_ids": overdue,
        "deadline_soon_task_ids": deadline_soon,
    }


def _parse_date(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).replace(tzinfo=None)
    except ValueError:
        return None

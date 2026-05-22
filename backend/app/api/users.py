from fastapi import APIRouter, Header, HTTPException
from datetime import datetime

from bson import ObjectId
from bson.errors import InvalidId

from app.core.config import settings
from app.core.mock_db import mock_db
from app.modules.users.schemas import UserCreate, UserUpdate, UserResponse, DepartmentCreate, DepartmentUpdate, DepartmentResponse
from app.modules.users.models import User, Department

router = APIRouter(prefix="/api/users", tags=["users"])
departments_router = APIRouter(prefix="/api/departments", tags=["departments"])


async def _get_user_by_id(user_id: str):
    if settings.mock_db:
        return await mock_db.find_one("users", user_id)
    try:
        return await User.get(ObjectId(user_id))
    except (InvalidId, ValueError):
        return None


async def _get_dept_by_id(dept_id: str):
    try:
        return await Department.get(ObjectId(dept_id))
    except (InvalidId, ValueError):
        return None


def _user_to_dict(user: User) -> dict:
    return {
        "id": str(user.id),
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "department_id": user.department_id,
        "telegram_id": user.telegram_id,
        "created_at": user.created_at,
    }


def _dept_to_dict(dept: Department) -> dict:
    return {
        "id": str(dept.id),
        "name": dept.name,
        "parent_id": dept.parent_id,
        "created_at": dept.created_at,
    }


def _user_role(user) -> str | None:
    return user.get("role") if isinstance(user, dict) else getattr(user, "role", None)


async def _require_admin(x_demo_user_id: str | None):
    user = await _get_user_by_id(x_demo_user_id) if x_demo_user_id else None
    if user and _user_role(user) == "admin":
        return
    raise HTTPException(status_code=403, detail="Только администратор может изменять пользователей и отделы")


@router.get("", response_model=list[UserResponse])
async def list_users():
    if settings.mock_db:
        return await mock_db.find_all("users")
    users = await User.find_all().to_list()
    return [_user_to_dict(u) for u in users]


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(user_id: str):
    if settings.mock_db:
        user = await mock_db.find_one("users", user_id)
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        return user
    user = await _get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return _user_to_dict(user)


@router.post("", response_model=UserResponse, status_code=201)
async def create_user(data: UserCreate, x_demo_user_id: str | None = Header(None)):
    await _require_admin(x_demo_user_id)
    if settings.mock_db:
        doc = await mock_db.insert_one("users", {
            **data.model_dump(),
            "created_at": datetime.now().isoformat(),
        })
        return doc
    user = User(**data.model_dump())
    await user.insert()
    return _user_to_dict(user)


@router.put("/{user_id}", response_model=UserResponse)
async def update_user(user_id: str, data: UserUpdate, x_demo_user_id: str | None = Header(None)):
    await _require_admin(x_demo_user_id)
    if settings.mock_db:
        updates = {k: v for k, v in data.model_dump(exclude_unset=True).items() if v is not None}
        updated = await mock_db.update_one("users", user_id, updates)
        if not updated:
            raise HTTPException(status_code=404, detail="User not found")
        return updated
    user = await _get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    updates = data.model_dump(exclude_unset=True)
    for k, v in updates.items():
        if v is not None:
            setattr(user, k, v)
    await user.save()
    return _user_to_dict(user)


@router.delete("/{user_id}", status_code=204)
async def delete_user(user_id: str, x_demo_user_id: str | None = Header(None)):
    await _require_admin(x_demo_user_id)
    if settings.mock_db:
        deleted = await mock_db.delete_one("users", user_id)
        if not deleted:
            raise HTTPException(status_code=404, detail="User not found")
        return
    user = await _get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    await user.delete()


@departments_router.get("", response_model=list[DepartmentResponse])
async def list_departments():
    if settings.mock_db:
        return await mock_db.find_all("departments")
    depts = await Department.find_all().to_list()
    return [_dept_to_dict(d) for d in depts]


@departments_router.get("/{dept_id}", response_model=DepartmentResponse)
async def get_department(dept_id: str):
    if settings.mock_db:
        dept = await mock_db.find_one("departments", dept_id)
        if not dept:
            raise HTTPException(status_code=404, detail="Department not found")
        return dept
    dept = await _get_dept_by_id(dept_id)
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
    return _dept_to_dict(dept)


@departments_router.post("", response_model=DepartmentResponse, status_code=201)
async def create_department(data: DepartmentCreate, x_demo_user_id: str | None = Header(None)):
    await _require_admin(x_demo_user_id)
    if settings.mock_db:
        doc = await mock_db.insert_one("departments", {
            **data.model_dump(),
            "created_at": datetime.now().isoformat(),
        })
        return doc
    dept = Department(**data.model_dump())
    await dept.insert()
    return _dept_to_dict(dept)


@departments_router.put("/{dept_id}", response_model=DepartmentResponse)
async def update_department(dept_id: str, data: DepartmentUpdate, x_demo_user_id: str | None = Header(None)):
    await _require_admin(x_demo_user_id)
    if settings.mock_db:
        updates = {k: v for k, v in data.model_dump(exclude_unset=True).items() if v is not None}
        updated = await mock_db.update_one("departments", dept_id, updates)
        if not updated:
            raise HTTPException(status_code=404, detail="Department not found")
        return updated
    dept = await _get_dept_by_id(dept_id)
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
    updates = data.model_dump(exclude_unset=True)
    for k, v in updates.items():
        if v is not None:
            setattr(dept, k, v)
    await dept.save()
    return _dept_to_dict(dept)


@departments_router.delete("/{dept_id}", status_code=204)
async def delete_department(dept_id: str, x_demo_user_id: str | None = Header(None)):
    await _require_admin(x_demo_user_id)
    if settings.mock_db:
        deleted = await mock_db.delete_one("departments", dept_id)
        if not deleted:
            raise HTTPException(status_code=404, detail="Department not found")
        return
    dept = await _get_dept_by_id(dept_id)
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
    await dept.delete()

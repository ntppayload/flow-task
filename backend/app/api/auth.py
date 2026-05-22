from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from bson import ObjectId

from app.core.config import settings
from app.core.mock_db import mock_db
from app.modules.users.models import User

router = APIRouter(prefix="/api/auth", tags=["auth"])


async def _get_user_by_id(user_id: str):
    from bson.errors import InvalidId
    try:
        return await User.get(ObjectId(user_id))
    except (InvalidId, ValueError):
        return None


class LoginRequest(BaseModel):
    user_id: str


class LoginResponse(BaseModel):
    id: str
    name: str
    email: str
    role: str
    department_id: str | None


@router.post("/login", response_model=LoginResponse)
async def login(data: LoginRequest):
    if settings.mock_db:
        user = await mock_db.find_one("users", data.user_id)
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        return LoginResponse(
            id=user["id"], name=user["name"], email=user["email"],
            role=user["role"], department_id=user.get("department_id"),
        )

    user = await _get_user_by_id(data.user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return LoginResponse(
        id=str(user.id), name=user.name, email=user.email,
        role=user.role, department_id=user.department_id,
    )


@router.get("/me", response_model=LoginResponse)
async def get_me(user_id: str):
    if settings.mock_db:
        user = await mock_db.find_one("users", user_id)
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        return LoginResponse(
            id=user["id"], name=user["name"], email=user["email"],
            role=user["role"], department_id=user.get("department_id"),
        )

    user = await _get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return LoginResponse(
        id=str(user.id), name=user.name, email=user.email,
        role=user.role, department_id=user.department_id,
    )


@router.get("/list")
async def list_users_for_login():
    if settings.mock_db:
        users = await mock_db.find_all("users")
        return [
            {"id": u["id"], "name": u["name"], "email": u.get("email"), "role": u["role"], "department_id": u.get("department_id")}
            for u in users
        ]

    users = await User.find_all().to_list()
    return [
        {"id": str(u.id), "name": u.name, "email": u.email, "role": u.role, "department_id": u.department_id}
        for u in users
    ]

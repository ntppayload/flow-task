from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class UserBase(BaseModel):
    name: str
    email: str
    role: Literal["employee", "team_lead", "admin"] = "employee"
    department_id: str | None = None
    telegram_id: str | None = None


class UserCreate(UserBase):
    pass


class UserResponse(UserBase):
    id: str
    created_at: str


class UserUpdate(BaseModel):
    name: str | None = None
    email: str | None = None
    role: Literal["employee", "team_lead", "admin"] | None = None
    department_id: str | None = None
    telegram_id: str | None = None


class DepartmentBase(BaseModel):
    name: str
    parent_id: str | None = None


class DepartmentCreate(DepartmentBase):
    pass


class DepartmentResponse(DepartmentBase):
    id: str
    created_at: str


class DepartmentUpdate(BaseModel):
    name: str | None = None
    parent_id: str | None = None

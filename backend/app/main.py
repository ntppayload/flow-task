from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import init_db
from app.core.seed import seed_data
from app.core.event_bus import event_bus
from app.api.users import router as users_router, departments_router
from app.api.tasks import router as tasks_router
from app.api.analytics import router as analytics_router
from app.api.ai import router as ai_router
from app.api.periods import router as periods_router
from app.api.auth import router as auth_router
from app.api.attachments import router as attachments_router
from app.api.notifications import router as notifications_router
from app.api.reports import router as reports_router

logger = logging.getLogger("taskflow")


async def on_task_created(data: dict):
    logger.info(f"Task created: {data['task_id']} - {data['title']}")


async def on_task_updated(data: dict):
    logger.info(f"Task updated: {data['task_id']}")


async def on_task_overdue(data: dict):
    logger.warning(f"Task overdue: {data['task_id']} - {data['title']}")


async def on_status_changed(data: dict):
    logger.info(f"Status changed: {data['task_id']} {data['old_status']} -> {data['new_status']}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    if settings.seed_data:
        await seed_data()

    await event_bus.subscribe("task.created", on_task_created)
    await event_bus.subscribe("task.updated", on_task_updated)
    await event_bus.subscribe("task.overdue", on_task_overdue)
    await event_bus.subscribe("status.changed", on_status_changed)

    yield


app = FastAPI(
    title="TaskFlow",
    description="Корпоративная система управления задачами",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(users_router)
app.include_router(departments_router)
app.include_router(tasks_router)
app.include_router(periods_router)
app.include_router(analytics_router)
app.include_router(ai_router)
app.include_router(attachments_router)
app.include_router(notifications_router)
app.include_router(reports_router)


@app.get("/health")
async def health():
    return {"status": "ok", "mock_db": settings.mock_db}

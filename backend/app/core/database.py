from beanie import init_beanie
from motor.motor_asyncio import AsyncIOMotorClient

from app.core.config import settings
from app.modules.users.models import User, Department
from app.modules.tasks.models import Attachment, Notification, Task


async def init_db():
    if settings.mock_db:
        return

    client = AsyncIOMotorClient(settings.mongodb_uri)
    await init_beanie(
        database=client.get_database(),
        document_models=[User, Department, Task, Notification, Attachment],
    )

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Header, HTTPException

from app.api.tasks import _get_user_by_id, _user_id
from app.core.config import settings
from app.core.mock_db import mock_db
from app.modules.tasks.models import Notification

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


def _notification_to_dict(notification: Notification) -> dict:
    return {
        "id": str(notification.id),
        "user_id": notification.user_id,
        "title": notification.title,
        "message": notification.message,
        "type": notification.type,
        "task_id": notification.task_id,
        "read": notification.read,
        "created_at": notification.created_at,
    }


@router.get("")
async def list_notifications(x_demo_user_id: str | None = Header(None)):
    current_user = await _get_user_by_id(x_demo_user_id)
    user_id = _user_id(current_user)
    if not user_id:
        return []
    if settings.mock_db:
        items = await mock_db.find_all("notifications", {"user_id": user_id})
        return sorted(items, key=lambda item: item.get("created_at", ""), reverse=True)
    items = await Notification.find(Notification.user_id == user_id).sort("-created_at").to_list()
    return [_notification_to_dict(item) for item in items]


@router.patch("/{notification_id}/read")
async def mark_notification_read(notification_id: str, x_demo_user_id: str | None = Header(None)):
    current_user = await _get_user_by_id(x_demo_user_id)
    user_id = _user_id(current_user)
    if settings.mock_db:
        item = await mock_db.find_one("notifications", notification_id)
        if not item:
            raise HTTPException(status_code=404, detail="Notification not found")
        if item.get("user_id") != user_id:
            raise HTTPException(status_code=403, detail="Not enough permissions")
        return await mock_db.update_one("notifications", notification_id, {"read": True})
    try:
        item = await Notification.get(ObjectId(notification_id))
    except (InvalidId, ValueError):
        item = None
    if not item:
        raise HTTPException(status_code=404, detail="Notification not found")
    if item.user_id != user_id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    item.read = True
    await item.save()
    return _notification_to_dict(item)

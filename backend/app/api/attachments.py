from pathlib import Path

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Header, HTTPException
from fastapi.responses import FileResponse

from app.api.tasks import _can_delete, _can_read, _get_task_by_id, _get_user_by_id, _task_to_dict
from app.core.config import settings
from app.core.mock_db import mock_db
from app.modules.tasks.models import Attachment

router = APIRouter(prefix="/api/attachments", tags=["attachments"])


async def _get_attachment(attachment_id: str):
    if settings.mock_db:
        return await mock_db.find_one("attachments", attachment_id)
    try:
        return await Attachment.get(ObjectId(attachment_id))
    except (InvalidId, ValueError):
        return None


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


async def _load_task(task_id: str):
    if settings.mock_db:
        return await mock_db.find_one("tasks", task_id)
    task = await _get_task_by_id(task_id)
    return _task_to_dict(task) if task else None


@router.get("/{attachment_id}/download")
async def download_attachment(attachment_id: str, x_demo_user_id: str | None = Header(None)):
    current_user = await _get_user_by_id(x_demo_user_id)
    attachment = await _get_attachment(attachment_id)
    if not attachment:
        raise HTTPException(status_code=404, detail="Attachment not found")
    item = attachment if isinstance(attachment, dict) else _attachment_to_dict(attachment)
    task = await _load_task(item["task_id"])
    if not task or not _can_read(current_user, task):
        raise HTTPException(status_code=403, detail="Not enough permissions")
    path = Path(item["storage_path"])
    if not path.exists():
        raise HTTPException(status_code=404, detail="File not found on disk")
    return FileResponse(path, filename=item["filename"], media_type=item.get("content_type") or "application/octet-stream")


@router.delete("/{attachment_id}", status_code=204)
async def delete_attachment(attachment_id: str, x_demo_user_id: str | None = Header(None)):
    current_user = await _get_user_by_id(x_demo_user_id)
    attachment = await _get_attachment(attachment_id)
    if not attachment:
        raise HTTPException(status_code=404, detail="Attachment not found")
    item = attachment if isinstance(attachment, dict) else _attachment_to_dict(attachment)
    task = await _load_task(item["task_id"])
    if not task or not _can_delete(current_user, task):
        raise HTTPException(status_code=403, detail="Not enough permissions")
    path = Path(item["storage_path"])
    if path.exists():
        path.unlink()
    if settings.mock_db:
        await mock_db.delete_one("attachments", attachment_id)
        return
    await attachment.delete()

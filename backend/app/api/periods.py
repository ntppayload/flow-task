from fastapi import APIRouter, Query

from app.modules.tasks.periods import get_periods, get_current_period

router = APIRouter(prefix="/api/periods", tags=["periods"])


@router.get("")
async def list_periods(
    type: str = Query("week", regex="^(year|quarter|month|week)$"),
    year: int | None = Query(None),
    month: int | None = Query(None),
):
    return get_periods(type, year, month)


@router.get("/current")
async def get_current():
    return get_current_period()

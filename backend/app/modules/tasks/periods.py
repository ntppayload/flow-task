from datetime import datetime, date
from typing import Literal
from pydantic import BaseModel


class Period(BaseModel):
    id: str
    type: Literal["year", "quarter", "month", "week"]
    label: str
    start_date: str
    end_date: str


def _get_year_periods(year: int | None = None) -> list[dict]:
    y = year or datetime.now().year
    return [{
        "id": f"year_{y}",
        "type": "year",
        "label": str(y),
        "start_date": f"{y}-01-01",
        "end_date": f"{y}-12-31",
    }]


def _get_quarter_periods(year: int | None = None) -> list[dict]:
    y = year or datetime.now().year
    quarters = [
        (1, "Q1", f"{y}-01-01", f"{y}-03-31"),
        (2, "Q2", f"{y}-04-01", f"{y}-06-30"),
        (3, "Q3", f"{y}-07-01", f"{y}-09-30"),
        (4, "Q4", f"{y}-10-01", f"{y}-12-31"),
    ]
    return [{
        "id": f"quarter_{y}_{q}",
        "type": "quarter",
        "label": f"{label} {y}",
        "start_date": start,
        "end_date": end,
    } for q, label, start, end in quarters]


def _get_month_periods(year: int | None = None, month: int | None = None) -> list[dict]:
    y = year or datetime.now().year
    m = month or datetime.now().month
    import calendar
    _, last_day = calendar.monthrange(y, m)
    return [{
        "id": f"month_{y}_{m}",
        "type": "month",
        "label": f"{m:02d}/{y}",
        "start_date": f"{y}-{m:02d}-01",
        "end_date": f"{y}-{m:02d}-{last_day}",
    }]


def _get_week_periods(year: int | None = None, month: int | None = None) -> list[dict]:
    y = year or datetime.now().year
    m = month or datetime.now().month
    import calendar
    _, last_day = calendar.monthrange(y, m)

    periods = []
    week_num = 1
    day = 1
    while day <= last_day:
        start = day
        end = min(day + 6, last_day)
        periods.append({
            "id": f"week_{y}_{m}_{week_num}",
            "type": "week",
            "label": f"Неделя {week_num} ({start:02d}-{end:02d}.{m:02d}.{y})",
            "start_date": f"{y}-{m:02d}-{start:02d}",
            "end_date": f"{y}-{m:02d}-{end:02d}",
        })
        day = end + 1
        week_num += 1
    return periods


def get_periods(period_type: str, year: int | None = None, month: int | None = None) -> list[dict]:
    if period_type == "year":
        return _get_year_periods(year)
    if period_type == "quarter":
        return _get_quarter_periods(year)
    if period_type == "month":
        return _get_month_periods(year, month)
    if period_type == "week":
        return _get_week_periods(year, month)
    return []


def get_current_period() -> dict:
    now = datetime.now()
    year = now.year
    month = now.month
    quarter = (month - 1) // 3 + 1

    import calendar
    _, last_day = calendar.monthrange(year, month)

    week_num = 1
    day = 1
    while day <= now.day:
        end = min(day + 6, last_day)
        if now.day <= end:
            break
        day = end + 1
        week_num += 1

    return {
        "year": {
            "id": f"year_{year}",
            "type": "year",
            "label": str(year),
            "start_date": f"{year}-01-01",
            "end_date": f"{year}-12-31",
        },
        "quarter": {
            "id": f"quarter_{year}_{quarter}",
            "type": "quarter",
            "label": f"Q{quarter} {year}",
            "start_date": f"{year}-{(quarter-1)*3+1:02d}-01",
            "end_date": f"{year}-{quarter*3:02d}-{calendar.monthrange(year, quarter*3)[1]}",
        },
        "month": {
            "id": f"month_{year}_{month}",
            "type": "month",
            "label": f"{month:02d}/{year}",
            "start_date": f"{year}-{month:02d}-01",
            "end_date": f"{year}-{month:02d}-{last_day}",
        },
        "week": {
            "id": f"week_{year}_{month}_{week_num}",
            "type": "week",
            "label": f"Неделя {week_num}",
            "start_date": f"{year}-{month:02d}-{day:02d}",
            "end_date": f"{year}-{month:02d}-{min(day+6, last_day):02d}",
        },
    }

import asyncio
from app.core.mock_db import mock_db

async def test():
    tasks = await mock_db.find_all("tasks")
    print(f"Found {len(tasks)} tasks")
    for t in tasks:
        print(f"  {t['id']}: {t.get('title', 'no title')}")

asyncio.run(test())

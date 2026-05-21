import asyncio
from collections import defaultdict
from typing import Any, Callable, Coroutine


class EventBus:
    def __init__(self):
        self._subscribers: dict[str, list[Callable[[dict[str, Any]], Coroutine]]] = defaultdict(list)

    async def subscribe(self, event: str, handler: Callable[[dict[str, Any]], Coroutine]) -> None:
        self._subscribers[event].append(handler)

    async def publish(self, event: str, data: dict[str, Any]) -> None:
        handlers = self._subscribers.get(event, [])
        tasks = [handler(data) for handler in handlers]
        if tasks:
            await asyncio.gather(*tasks, return_exceptions=True)


event_bus = EventBus()

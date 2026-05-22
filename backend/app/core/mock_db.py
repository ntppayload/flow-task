import json
import os
from typing import Any

DATA_FILE = os.path.join(os.path.dirname(__file__), "mock_data.json")


class InMemoryStore:
    def __init__(self):
        self._collections: dict[str, list[dict[str, Any]]] = {}
        self._counters: dict[str, int] = {}
        self._load()

    def _load(self):
        if os.path.exists(DATA_FILE):
            with open(DATA_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                self._collections = data.get("collections", {})
                self._counters = data.get("counters", {})

    def _save(self):
        with open(DATA_FILE, "w", encoding="utf-8") as f:
            json.dump({"collections": self._collections, "counters": self._counters}, f, ensure_ascii=False, indent=2)

    async def reset(self):
        self._collections = {}
        self._counters = {}
        self._save()

    def _get_collection(self, name: str) -> list[dict[str, Any]]:
        if name not in self._collections:
            self._collections[name] = []
        return self._collections[name]

    def _next_id(self, collection: str) -> str:
        self._counters[collection] = self._counters.get(collection, 0) + 1
        return f"{collection}_{self._counters[collection]}"

    async def insert_one(self, collection: str, document: dict[str, Any]) -> dict[str, Any]:
        doc = {**document, "id": document.get("id") or self._next_id(collection)}
        self._get_collection(collection).append(doc)
        self._save()
        return doc

    async def find_all(self, collection: str, filters: dict[str, Any] | None = None) -> list[dict[str, Any]]:
        docs = self._get_collection(collection)
        if not filters:
            return docs
        return [d for d in docs if all(d.get(k) == v for k, v in filters.items())]

    async def find_one(self, collection: str, doc_id: str) -> dict[str, Any] | None:
        return next((d for d in self._get_collection(collection) if d.get("id") == doc_id), None)

    async def update_one(self, collection: str, doc_id: str, updates: dict[str, Any]) -> dict[str, Any] | None:
        for doc in self._get_collection(collection):
            if doc.get("id") == doc_id:
                doc.update(updates)
                self._save()
                return doc
        return None

    async def delete_one(self, collection: str, doc_id: str) -> bool:
        docs = self._get_collection(collection)
        for i, doc in enumerate(docs):
            if doc.get("id") == doc_id:
                docs.pop(i)
                self._save()
                return True
        return False


mock_db = InMemoryStore()

# TaskFlow — Контекст проекта для AI-агента

> Этот файл содержит всю необходимую информацию для продолжения разработки в новых сессиях.

---

## О проекте

Корпоративная веб-система для планирования, контроля и анализа задач с иерархией периодов (год → квартал → месяц → неделя), дашбордами и AI-помощником. Развёртывание внутри корпоративного контура, без зависимости от платных внешних SaaS.

**Целевые пользователи:**
- **Сотрудник** — видит свои задачи, меняет статусы, комментирует
- **Руководитель команды** — создаёт задачи, назначает ответственных, получает AI-сводки
- **Руководитель подразделения/админ** — аналитика по отделам, управленческие инсайты от AI

---

## Технологический стек

| Слой | Технология |
|------|-----------|
| Backend | Python, FastAPI (асинхронный), Pydantic v2, Beanie (MongoDB ODM) |
| Frontend | React + Vite, TypeScript, Zustand, Recharts, Mantine или Ant Design, Axios |
| БД | MongoDB (денормализация часто используемых полей) |
| AI | OpenRouter (приоритет) / Ollama (локальный), паттерн адаптера, строго JSON |
| Инфраструктура | Docker + Docker Compose, feature-flags через env |
| Интеграции | Telegram-бот на aiogram 3.x (polling/webhook) |

---

## Структура проекта

```
act-hackaton/
├── backend/
│   ├── app/
│   │   ├── core/               # config.py, database.py, event_bus.py
│   │   ├── modules/
│   │   │   ├── users/          # User, Department models + CRUD
│   │   │   ├── tasks/          # Task model + CRUD + events
│   │   │   ├── analytics/      # Aggregation endpoints
│   │   │   ├── ai/             # AI providers, prompts, schemas
│   │   │   └── notifications/  # Telegram notifier
│   │   ├── api/                # Thin route layer
│   │   └── main.py             # App entry point
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── features/           # Zustand stores by feature
│   │   │   ├── tasks/
│   │   │   ├── dashboard/
│   │   │   ├── ai/
│   │   │   └── auth/
│   │   ├── shared/             # UI components, API client, utils
│   │   ├── pages/              # Route pages
│   │   └── main.tsx
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml
├── docker-compose.override.yml
├── .env.example
├── PLAN.md                     # Детальный план разработки
└── AGENTS.md                   # Этот файл
```

---

## Архитектурные принципы

1. **Модульность** — каждый функциональный блок в отдельном модуле, регистрация централизованная
2. **Event-bus** — события `task.created`, `task.updated`, `task.overdue`, `status.changed`; подписчики реагируют независимо
3. **Суверенность данных** — всё в MongoDB внутри периметра; внешние AI-вызовы опциональны
4. **Иерархия через parent_task_id + period** — годовая цель → квартальная → месячная → недельная
5. **AI как слой** — чат, контекстные подсказки, автоматические действия; graceful degradation

---

## Модель данных (ключевые сущности)

### User
```python
id, name, email, role: Literal["employee", "team_lead", "admin"],
department_id, telegram_id, created_at
```

### Department
```python
id, name, parent_id (опционально для иерархии), created_at
```

### Task
```python
id, title, description, assignee_id, department_id,
parent_task_id, period: Literal["year", "quarter", "month", "week"],
deadline, priority: Literal["low", "medium", "high", "critical"],
status: Literal["new", "in_progress", "in_review", "done", "overdue"],
created_at, updated_at, created_by,
history: List[HistoryEntry]
```

### HistoryEntry
```python
user_id, action, timestamp, old_value, new_value
```

---

## AI-модуль: ключевые детали

### Интерфейс провайдера
```python
class AIProvider(Protocol):
    async def chat(self, messages: list, response_schema: type[BaseModel]) -> BaseModel: ...
```

### Провайдеры
- `OpenRouterProvider` — HTTP к OpenRouter API, модель `qwen3.6` или `chatgpt-120b-oss`
- `OllamaProvider` — HTTP к локальному Ollama
- Переключение через env `AI_PROVIDER=openrouter|ollama`

### Pydantic-схемы ответов
```python
class RiskItem(BaseModel):
    task_id: str
    task_title: str
    risk_level: Literal["low", "medium", "high", "critical"]
    reason: str
    recommendation: str

class RiskAnalysisResponse(BaseModel):
    items: list[RiskItem]
    summary: str

class WeeklyReportResponse(BaseModel):
    completed: list[str]
    in_progress: list[str]
    risks: list[str]
    recommendations: list[str]
    summary_text: str

class TaskExtractionResponse(BaseModel):
    title: str
    assignee_name: str | None
    department_name: str | None
    deadline: str | None
    priority: Literal["low", "medium", "high", "critical"] | None
    period: Literal["year", "quarter", "month", "week"] | None
```

### AI Endpoints
- `POST /api/ai/analyze-risks` — анализ рисков
- `POST /api/ai/generate-report` — отчёт за период
- `POST /api/ai/extract-task` — создание задачи из текста
- `POST /api/ai/chat` — общий чат с контекстом

---

## API Endpoints (план)

### Users
- `GET /api/users` — список пользователей
- `GET /api/users/{id}` — пользователь
- `POST /api/users` — создать
- `PUT /api/users/{id}` — обновить
- `GET /api/departments` — список отделов
- `POST /api/departments` — создать отдел

### Tasks
- `GET /api/tasks` — список с фильтрами (department, assignee, status, period, priority, deadline_from, deadline_to)
- `GET /api/tasks/{id}` — задача
- `POST /api/tasks` — создать
- `PUT /api/tasks/{id}` — обновить
- `DELETE /api/tasks/{id}` — удалить
- `GET /api/tasks/{id}/history` — история изменений

### Analytics
- `GET /api/analytics/summary` — сводка: всего, по статусам, по отделам
- `GET /api/analytics/overdue` — просроченные + в зоне риска
- `GET /api/analytics/workload` — загрузка сотрудников
- `GET /api/analytics/plan-fulfillment` — выполнение планов

### Periods
- `GET /api/periods` — список периодов
- `GET /api/periods/current` — текущий период

### AI
- `POST /api/ai/analyze-risks`
- `POST /api/ai/generate-report`
- `POST /api/ai/extract-task`
- `POST /api/ai/chat`

---

## Feature Flags

| Flag | Описание | Default |
|------|----------|---------|
| `AI_ENABLED` | Включить AI-функционал | `true` |
| `AI_PROVIDER` | `openrouter` или `ollama` | `openrouter` |
| `TELEGRAM_ENABLED` | Включить Telegram-уведомления | `false` |
| `SEED_DATA` | Загрузить тестовые данные при старте | `true` |

---

## Event-bus

Простой in-process pub/sub:

```python
class EventBus:
    async def subscribe(self, event: str, handler: Callable)
    async def publish(self, event: str, data: dict)
```

События:
- `task.created` → уведомление ответственному, AI-анализ
- `task.updated` → логирование в history
- `task.overdue` → уведомление + AI-рекомендации
- `status.changed` → уведомление создателю

---

## Статусы задач

| Статус | Описание |
|--------|----------|
| `new` | Новая задача |
| `in_progress` | В работе |
| `in_review` | На согласовании |
| `done` | Выполнена |
| `overdue` | Просрочена (автоматически при просрочке дедлайна) |

---

## Приоритизация для хакатона

| Приоритет | Фазы | Результат |
|-----------|------|-----------|
| **P0** | 1, 3, 5, 6 (базовый) | Рабочее демо: задачи + дашборд + AI-сводка |
| **P1** | 2, 4, 6 (полный), 7 | Полная система: пользователи, иерархия, Telegram |
| **P2** | 8, SmartCursor, плагины | Полированный UX |

---

## Текущий статус разработки

> **Обновлять после каждой сессии**

- [x] Фаза 1: Инфраструктура и каркас
- [x] Фаза 2: Модуль пользователей и отделов
- [x] Фаза 3: Модуль задач
- [x] Фаза 4: Периоды и иерархия
- [x] Фаза 5: Дашборды и аналитика
- [ ] Фаза 6: AI-модуль
- [ ] Фаза 7: Telegram-уведомления
- [ ] Фаза 8: Полировка и тестирование

### Выполнено в Фазе 1:
- Docker Compose (mongodb, backend, frontend) + override для hot-reload
- `.env.example` со всеми feature-flags
- Backend: FastAPI, config (pydantic-settings), database (beanie), event_bus
- Backend: mock_db (in-memory с JSON persist) для тестирования без MongoDB
- Backend: API роуты — users (CRUD), tasks (CRUD + filters), analytics (summary/overdue/workload/plan-fulfillment), ai (mock responses)
- Frontend: Vite + React + TypeScript, Mantine UI, Zustand, Axios, React Router
- Frontend: Layout с sidebar, страницы Dashboard/Tasks/AI
- Флаг `MOCK_DB=true` в `.env` — работает без MongoDB

### Выполнено в Фазе 5:
- Frontend: DashboardPage с Recharts (pie chart по статусам, bar chart по отделам)
- Frontend: Загрузка сотрудников (horizontal bar chart)
- Frontend: Выполнение планов (progress bars по периодам)
- Frontend: PriorityAlerts — таблица задач high/critical
- Frontend: OverdueList — список просроченных задач
- Frontend: KanbanBoard — drag-and-drop канбан-доска
- Frontend: Auth система — login page, role-based UI
- Frontend: Role-based filtering — employee видит свои, team_lead видит отдел, admin видит все
- Backend: /api/auth/login, /api/auth/list endpoints
- Backend: Role-based task filtering в /api/tasks
- Backend: модели User, Department (Pydantic schemas)
- Backend: CRUD endpoints для пользователей и отделов
- Backend: seed-скрипт с тестовыми данными (6 пользователей, 5 отделов, 6 задач)
- Frontend: userStore, departmentStore с API calls
- Frontend: страница `/users` с таблицей и формой создания
- Frontend: RoleGuard компонент
- Frontend: DashboardPage подключён к `/api/analytics/summary`
- Frontend: TasksPage подключён к `/api/tasks` с формой создания

### Выполнено в Фазе 3:
- Backend: Event-bus с подписчиками (task.created, task.updated, task.overdue, status.changed)
- Backend: TaskHistory — запись всех изменений с old_value/new_value
- Backend: Автоматический перевод в overdue при просрочке дедлайна
- Backend: mock_db с JSON persist (mock_data.json)
- Backend: Endpoint POST /api/tasks/check-overdue
- Frontend: TaskFilters — фильтры по статусу, приоритету, периоду
- Frontend: TaskHistory — модальное окно с Timeline
- Frontend: fetchTasks с query params для фильтрации

### Команды запуска:
```bash
# Backend (mock mode)
cd backend
uvicorn app.main:app --host 0.0.0.0 --port 8000

# Frontend
cd frontend
npx vite --host 0.0.0.0 --port 5173
```

### API Endpoints:
- `GET /api/users` — список пользователей
- `POST /api/users` — создать пользователя
- `PUT /api/users/{id}` — обновить
- `DELETE /api/users/{id}` — удалить
- `GET /api/departments` — список отделов
- `POST /api/departments` — создать отдел
- `GET /api/tasks` — список задач с фильтрами (status, priority, period, department, assignee, deadline_from, deadline_to)
- `GET /api/tasks/{id}` — задача
- `POST /api/tasks` — создать задачу
- `PUT /api/tasks/{id}` — обновить
- `DELETE /api/tasks/{id}` — удалить
- `GET /api/tasks/{id}/history` — история изменений
- `POST /api/tasks/check-overdue` — проверить просроченные
- `GET /api/analytics/summary` — сводка
- `GET /api/analytics/overdue` — просроченные
- `GET /api/analytics/workload` — загрузка
- `GET /api/analytics/plan-fulfillment` — выполнение планов
- `POST /api/ai/analyze-risks` — анализ рисков (mock)
- `POST /api/ai/generate-report` — отчёт (mock)
- `POST /api/ai/extract-task` — создание из текста (mock)
- `POST /api/ai/chat` — чат (mock)

---

## Замечания и принятые решения

> **Добавлять по мере разработки**

| Дата | Решение | Обоснование |
|------|---------|-------------|
| — | Beanie вместо Motor | Типизация, меньше boilerplate |
| — | Event-bus in-process | MVP, один контейнер |
| — | Денормализация department в Task | Упрощение агрегаций |
| — | OpenRouter приоритет | Быстрый старт без GPU |
| — | Zustand вместо Redux | Меньше boilerplate |

---

## Команды для разработки

### Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

### Docker
```bash
docker-compose up -d          # prod
docker-compose -f docker-compose.yml -f docker-compose.override.yml up  # dev с hot-reload
```

### MongoDB
```bash
docker exec -it mongodb mongosh
use taskflow
```

---

## Важные правила кода

- НЕ добавлять комментарии без запроса
- Следовать существующему стилю кода
- Использовать типизацию везде (Python + TypeScript)
- Pydantic v2 для всех схем валидации
- Асинхронные операции везде где возможно
- AI-ответы всегда валидировать через Pydantic перед использованием
- Feature flags проверять перед выполнением опциональной логики

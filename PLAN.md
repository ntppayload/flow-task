# План разработки: TaskFlow — Корпоративная система управления задачами

## Обзор архитектуры

```
act-hackaton/
├── backend/                    # FastAPI приложение
│   ├── app/
│   │   ├── core/               # Конфиг, БД, event-bus, feature-flags
│   │   ├── modules/            # Функциональные модули
│   │   │   ├── users/          # Пользователи, роли, отделы
│   │   │   ├── tasks/          # CRUD задач, периоды, иерархия
│   │   │   ├── analytics/      # Агрегации, дашборды, метрики
│   │   │   ├── ai/             # AI-провайдер, промпты, валидация
│   │   │   └── notifications/  # Telegram-бот, нотификаторы
│   │   ├── api/                # Роуты (тонкий слой, делегирует модулям)
│   │   └── main.py             # Точка входа, регистрация модулей
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/                   # React + Vite приложение
│   ├── src/
│   │   ├── features/           # Фичи по слайсам (zustand stores)
│   │   │   ├── tasks/          # Список, фильтры, формы задач
│   │   │   ├── dashboard/      # Графики, карточки метрик
│   │   │   ├── ai/             # Чат, контекстные подсказки
│   │   │   └── auth/           # Авторизация, профиль
│   │   ├── shared/             # UI-компоненты, утилиты, API-клиент
│   │   ├── pages/              # Страницы роутинга
│   │   └── main.tsx
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml
├── docker-compose.override.yml
└── .env.example
```

---

## Фаза 1: Инфраструктура и каркас (День 1)

### 1.1. Docker-окружение
- [x] `docker-compose.yml`: MongoDB, backend, frontend, (опционально Ollama)
- [x] `docker-compose.override.yml`: hot-reload для dev-режима
- [x] `.env.example`: все feature-flags и конфиги
- [x] Сеть между контейнерами, volumes для MongoDB

### 1.2. Backend: каркас FastAPI
- [x] `app/main.py`: создание app, CORS, health-check
- [x] `app/core/config.py`: Settings через pydantic-settings (MongoDB URI, AI provider, feature flags)
- [x] `app/core/database.py`: инициализация Beanie, подключение к MongoDB
- [x] `app/core/event_bus.py`: простой async event-bus (pub/sub)
- [x] Базовая структура модулей (пустые `__init__.py`)

### 1.3. Frontend: каркас React + Vite
- [x] Инициализация Vite + TypeScript
- [x] Установка UI-кита (Mantine или Ant Design)
- [x] Установка Zustand, Recharts, Axios, React Router
- [x] Базовый роутинг: `/dashboard`, `/tasks`, `/ai`
- [x] Axios instance с интерцепторами (auth header, error handling)
- [x] Layout: sidebar + header + content area

---

## Фаза 2: Модуль пользователей и отделов (День 1-2)

### 2.1. Backend: models & CRUD
- [x] Beanie модель `User`: id, name, email, role (employee/team_lead/admin), department_id, telegram_id
- [x] Beanie модель `Department`: id, name, parent_id (для иерархии отделов)
- [x] CRUD endpoints: `/api/users`, `/api/departments`
- [x] Seed-скрипт: создание тестовых пользователей и отделов

### 2.2. Frontend: управление пользователями
- [x] Zustand store `authStore`: текущий пользователь, роль
- [x] Zustand store `userStore`: список пользователей, CRUD
- [x] Zustand store `departmentStore`: список отделов, CRUD
- [x] Страница `/users` (для админа): список, фильтр по отделу
- [x] Компонент `RoleGuard`: ограничение UI по роли

---

## Фаза 3: Модуль задач (День 2-3)

### 3.1. Backend: модель и CRUD
- [x] Beanie модель `Task`:
  - title, description, assignee_id, department_id
  - parent_task_id (иерархия), period (year/quarter/month/week)
  - deadline, priority (low/medium/high/critical), status
  - created_at, updated_at, created_by
  - history: List[HistoryEntry] (user, action, timestamp, old_value, new_value)
- [x] Статусы: `new`, `in_progress`, `in_review`, `done`, `overdue`
- [x] CRUD endpoints: `/api/tasks`
- [x] Фильтрация: по department, assignee, status, period, priority, deadline range
- [x] Автоматический перевод в `overdue` при просрочке дедлайна (фоновая задача / cron)

### 3.2. Event-bus интеграция
- [x] Событие `task.created` — публикуется при создании
- [x] Событие `task.updated` — при изменении статуса/ответственного/дедлайна
- [x] Событие `task.overdue` — при обнаружении просрочки
- [x] Событие `status.changed` — подмножество task.updated

### 3.3. Frontend: задачи
- [x] Zustand store `taskStore`: tasks, filters, loading states
- [x] Страница `/tasks`: таблица/карточки с задачами
- [x] Компонент `TaskFilters`: комбинированные фильтры
- [x] Компонент `TaskForm`: создание/редактирование задачи
- [x] Компонент `TaskCard`: превью задачи с быстрыми действиями
- [x] Компонент `TaskHistory`: лента изменений

---

## Фаза 4: Периоды и иерархия (День 3)

### 4.1. Backend
- [x] Модель `Period`: type (year/quarter/month/week), start_date, end_date, label
- [x] Endpoint `/api/periods`: список периодов, генерация на лету
- [x] Helper: автоопределение текущего периода по дате
- [x] Агрегация задач по иерархии: дочерние задачи родительского периода

### 4.2. Frontend
- [x] Компонент `PeriodSelector`: переключение год → квартал → месяц → неделя
- [x] Отображение иерархии: дерево задач с раскрытием
- [x] Фильтрация задач по выбранному периоду

---

## Фаза 5: Дашборды и аналитика (День 3-4)

### 5.1. Backend: агрегации
- [x] Endpoint `/api/analytics/summary`: общее кол-во, по статусам, по отделам
- [x] Endpoint `/api/analytics/overdue`: просроченные + в зоне риска
- [x] Endpoint `/api/analytics/workload`: загрузка сотрудников по периодам
- [x] Endpoint `/api/analytics/plan-fulfillment`: выполнение планов по горизонтам
- [x] MongoDB aggregation pipelines для эффективных выборок

### 5.2. Frontend: визуализация
- [x] Страница `/dashboard`: главная панель руководителя
- [x] Компонент `StatusChart`: pie/bar chart распределения по статусам
- [x] Компонент `DepartmentChart`: bar chart по отделам
- [x] Компонент `OverdueList`: список просроченных с подсветкой
- [x] Компонент `WorkloadChart`: загрузка сотрудников (bar/heatmap)
- [x] Компонент `PriorityAlerts`: задачи high/critical требующие внимания
- [x] Компонент `PeriodFulfillment`: прогресс-бары выполнения планов
- [x] Компонент `KanbanBoard`: drag-and-drop канбан-доска
- [x] Auth система: login page, role-based UI
- [x] Role-based filtering: employee видит свои, team_lead видит отдел, admin видит все

---

## Фаза 6: AI-модуль (День 4-5)

### 6.1. Backend: архитектура провайдеров
- [ ] Интерфейс `AIProvider`: async method `chat(messages, schema) -> dict`
- [ ] Реализация `OpenRouterProvider`: HTTP calls к OpenRouter API
- [ ] Реализация `OllamaProvider`: HTTP calls к локальному Ollama
- [ ] Фабрика провайдеров: выбор через env `AI_PROVIDER=openrouter|ollama`
- [ ] Pydantic-схемы для валидации AI-ответов

### 6.2. Промпт-шаблоны
- [ ] `risk_analysis`: анализ списка задач на предмет рисков просрочки
- [ ] `weekly_report`: генерация краткого текстового отчёта по задачам отдела за неделю
- [ ] `task_from_text`: извлечение структурированных данных из свободного текста

### 6.3. AI endpoints
- [ ] `POST /api/ai/analyze-risks`: анализ рисков по фильтру
- [ ] `POST /api/ai/generate-report`: отчёт за период
- [ ] `POST /api/ai/extract-task`: создание задачи из текста
- [ ] `POST /api/ai/chat`: общий чат с контекстом задач

### 6.4. Frontend: AI-интерфейс
- [ ] Компонент `AIChatPanel`: боковая панель чата с историей
- [ ] Компонент `QuickAIActions`: кнопки «Анализ рисков», «Отчёт», «Создать из текста»
- [ ] Компонент `SmartCursor`: контекстные подсказки при фокусе на полях
- [ ] Компонент `AIResponseCard`: форматированный вывод AI-ответов

---

## Фаза 7: Telegram-уведомления (День 5)

### 7.1. Backend: нотификатор
- [ ] Модуль `notifications/telegram_notifier.py`: aiogram 3.x
- [ ] Подписка на события event-bus
- [ ] Feature flag `TELEGRAM_ENABLED`

### 7.2. Frontend: привязка Telegram
- [ ] Поле `telegram_id` в профиле пользователя

---

## Фаза 8: Полировка и тестирование (День 5-6)

### 8.1. Backend
- [ ] Обработка ошибок, логирование, rate limiting для AI
- [ ] Graceful degradation при недоступности AI

### 8.2. Frontend
- [ ] Loading states, error boundaries, адаптивность, валидация форм

### 8.3. Интеграция
- [ ] End-to-end тест, проверка feature flags, API docs

---

## Приоритизация для хакатона

| Приоритет | Что включено | Результат |
|-----------|-------------|-----------|
| P0 (обязательно) | Фаза 1, 3, 5, 6 (базовый) | Рабочее приложение с задачами, дашбордом, AI-сводкой |
| P1 (желательно) | Фаза 2, 4, 6 (полный), 7 | Полная система с пользователями, иерархией, Telegram |
| P2 (бонус) | Фаза 8, SmartCursor, плагины | Полированный UX, расширяемость |

---

## Feature Flags

| Flag | Описание | Default |
|------|----------|---------|
| `AI_ENABLED` | Включить AI-функционал | `true` |
| `AI_PROVIDER` | `openrouter` или `ollama` | `openrouter` |
| `TELEGRAM_ENABLED` | Включить Telegram-уведомления | `false` |
| `SEED_DATA` | Загрузить тестовые данные при старте | `true` |

---

## Технологический стек

**Backend:** Python, FastAPI, Pydantic v2, Beanie (MongoDB ODM)
**Frontend:** React + Vite, TypeScript, Zustand, Recharts, Mantine/Ant Design, Axios
**БД:** MongoDB (денормализация часто используемых полей)
**AI:** OpenRouter (приоритет) / Ollama (локальный), паттерн адаптера, строго JSON + Pydantic
**Инфраструктура:** Docker + Docker Compose, feature-flags через env
**Интеграции:** Telegram-бот на aiogram 3.x

---

## Ключевые архитектурные решения

| Решение | Обоснование |
|---------|-------------|
| Beanie вместо Motor напрямую | Типизация, удобные модели, меньше boilerplate |
| Event-bus in-process (не Redis) | MVP, один контейнер backend; масштабирование — позже |
| Денормализация department в Task | Упрощение агрегаций, меньше joins |
| OpenRouter приоритет | Быстрый старт без локального GPU; Ollama как fallback |
| Zustand вместо Redux | Меньше boilerplate, проще для хакатона |
| AI как слой, а не фича | Работает в фоне, не блокирует интерфейс, graceful degradation |

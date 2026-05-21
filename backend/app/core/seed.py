from datetime import datetime

from app.core.config import settings
from app.modules.users.models import User, Department
from app.modules.tasks.models import Task


async def seed_data():
    if settings.mock_db:
        from app.core.mock_db import mock_db
        existing = await mock_db.find_all("departments")
        if existing:
            return

        departments = [
            {"id": "dept_1", "name": "Разработка", "parent_id": None, "created_at": "2026-01-01T00:00:00"},
            {"id": "dept_2", "name": "Дизайн", "parent_id": None, "created_at": "2026-01-01T00:00:00"},
            {"id": "dept_3", "name": "Маркетинг", "parent_id": None, "created_at": "2026-01-01T00:00:00"},
            {"id": "dept_4", "name": "Backend", "parent_id": "dept_1", "created_at": "2026-01-01T00:00:00"},
            {"id": "dept_5", "name": "Frontend", "parent_id": "dept_1", "created_at": "2026-01-01T00:00:00"},
        ]
        for dept in departments:
            await mock_db.insert_one("departments", dept)

        users = [
            {"id": "user_1", "name": "Иван Петров", "email": "ivan@company.ru", "role": "admin", "department_id": "dept_1", "telegram_id": None, "created_at": "2026-01-01T00:00:00"},
            {"id": "user_2", "name": "Анна Сидорова", "email": "anna@company.ru", "role": "team_lead", "department_id": "dept_4", "telegram_id": None, "created_at": "2026-01-01T00:00:00"},
            {"id": "user_3", "name": "Пётр Козлов", "email": "petr@company.ru", "role": "employee", "department_id": "dept_4", "telegram_id": None, "created_at": "2026-01-01T00:00:00"},
            {"id": "user_4", "name": "Мария Волкова", "email": "maria@company.ru", "role": "employee", "department_id": "dept_5", "telegram_id": None, "created_at": "2026-01-01T00:00:00"},
            {"id": "user_5", "name": "Дмитрий Новиков", "email": "dmitry@company.ru", "role": "team_lead", "department_id": "dept_2", "telegram_id": None, "created_at": "2026-01-01T00:00:00"},
            {"id": "user_6", "name": "Елена Смирнова", "email": "elena@company.ru", "role": "employee", "department_id": "dept_3", "telegram_id": None, "created_at": "2026-01-01T00:00:00"},
        ]
        for user in users:
            await mock_db.insert_one("users", user)

        tasks = [
            {"id": "tasks_1", "title": "Разработать API авторизации", "description": "Реализовать JWT-аутентификацию", "assignee_id": "user_3", "department_id": "dept_4", "parent_task_id": None, "period": "quarter", "deadline": "2026-03-31", "priority": "high", "status": "in_progress", "created_by": "user_2", "created_at": "2026-01-15T00:00:00", "updated_at": "2026-01-20T00:00:00", "history": []},
            {"id": "tasks_2", "title": "Дизайн главной страницы", "description": "Создать макет в Figma", "assignee_id": "user_5", "department_id": "dept_2", "parent_task_id": None, "period": "month", "deadline": "2026-02-28", "priority": "medium", "status": "new", "created_by": "user_1", "created_at": "2026-01-10T00:00:00", "updated_at": "2026-01-10T00:00:00", "history": []},
            {"id": "tasks_3", "title": "Настроить CI/CD пайплайн", "description": "GitHub Actions + Docker", "assignee_id": "user_4", "department_id": "dept_5", "parent_task_id": None, "period": "week", "deadline": "2026-01-25", "priority": "critical", "status": "overdue", "created_by": "user_2", "created_at": "2026-01-18T00:00:00", "updated_at": "2026-01-26T00:00:00", "history": []},
            {"id": "tasks_4", "title": "Подготовить презентацию для клиента", "description": "Q1 результаты", "assignee_id": "user_6", "department_id": "dept_3", "parent_task_id": None, "period": "week", "deadline": "2026-02-01", "priority": "high", "status": "in_review", "created_by": "user_1", "created_at": "2026-01-22T00:00:00", "updated_at": "2026-01-28T00:00:00", "history": []},
            {"id": "tasks_5", "title": "Рефакторинг модуля задач", "description": "Перевести на Beanie", "assignee_id": "user_3", "department_id": "dept_4", "parent_task_id": "tasks_1", "period": "week", "deadline": "2026-02-07", "priority": "medium", "status": "done", "created_by": "user_2", "created_at": "2026-01-20T00:00:00", "updated_at": "2026-02-05T00:00:00", "history": []},
            {"id": "tasks_6", "title": "Интеграция Telegram-бота", "description": "Уведомления о задачах", "assignee_id": "user_4", "department_id": "dept_5", "parent_task_id": None, "period": "month", "deadline": "2026-02-15", "priority": "low", "status": "new", "created_by": "user_1", "created_at": "2026-01-25T00:00:00", "updated_at": "2026-01-25T00:00:00", "history": []},
        ]
        for task in tasks:
            await mock_db.insert_one("tasks", task)
        return

    existing = await Department.find_all().to_list()
    if existing:
        return

    dev = Department(name="Разработка")
    await dev.insert()
    design = Department(name="Дизайн")
    await design.insert()
    marketing = Department(name="Маркетинг")
    await marketing.insert()
    backend = Department(name="Backend", parent_id=str(dev.id))
    await backend.insert()
    frontend = Department(name="Frontend", parent_id=str(dev.id))
    await frontend.insert()

    dept_map = {
        "Разработка": str(dev.id),
        "Дизайн": str(design.id),
        "Маркетинг": str(marketing.id),
        "Backend": str(backend.id),
        "Frontend": str(frontend.id),
    }

    users = [
        User(name="Иван Петров", email="ivan@company.ru", role="admin", department_id=dept_map["Разработка"]),
        User(name="Анна Сидорова", email="anna@company.ru", role="team_lead", department_id=dept_map["Backend"]),
        User(name="Пётр Козлов", email="petr@company.ru", role="employee", department_id=dept_map["Backend"]),
        User(name="Мария Волкова", email="maria@company.ru", role="employee", department_id=dept_map["Frontend"]),
        User(name="Дмитрий Новиков", email="dmitry@company.ru", role="team_lead", department_id=dept_map["Дизайн"]),
        User(name="Елена Смирнова", email="elena@company.ru", role="employee", department_id=dept_map["Маркетинг"]),
    ]
    for user in users:
        await user.insert()

    users_list = await User.find_all().to_list()
    user_map = {u.name: str(u.id) for u in users_list}

    tasks = [
        Task(title="Разработать API авторизации", description="Реализовать JWT-аутентификацию", assignee_id=user_map["Пётр Козлов"], department_id=dept_map["Backend"], parent_task_id=None, period="quarter", deadline="2026-03-31", priority="high", status="in_progress", created_by=user_map["Анна Сидорова"]),
        Task(title="Дизайн главной страницы", description="Создать макет в Figma", assignee_id=user_map["Дмитрий Новиков"], department_id=dept_map["Дизайн"], parent_task_id=None, period="month", deadline="2026-02-28", priority="medium", status="new", created_by=user_map["Иван Петров"]),
        Task(title="Настроить CI/CD пайплайн", description="GitHub Actions + Docker", assignee_id=user_map["Мария Волкова"], department_id=dept_map["Frontend"], parent_task_id=None, period="week", deadline="2026-01-25", priority="critical", status="overdue", created_by=user_map["Анна Сидорова"]),
        Task(title="Подготовить презентацию для клиента", description="Q1 результаты", assignee_id=user_map["Елена Смирнова"], department_id=dept_map["Маркетинг"], parent_task_id=None, period="week", deadline="2026-02-01", priority="high", status="in_review", created_by=user_map["Иван Петров"]),
        Task(title="Рефакторинг модуля задач", description="Перевести на Beanie", assignee_id=user_map["Пётр Козлов"], department_id=dept_map["Backend"], parent_task_id=None, period="week", deadline="2026-02-07", priority="medium", status="done", created_by=user_map["Анна Сидорова"]),
        Task(title="Интеграция Telegram-бота", description="Уведомления о задачах", assignee_id=user_map["Мария Волкова"], department_id=dept_map["Frontend"], parent_task_id=None, period="month", deadline="2026-02-15", priority="low", status="new", created_by=user_map["Иван Петров"]),
    ]
    for task in tasks:
        await task.insert()

from app.core.config import settings
from app.modules.tasks.models import Task
from app.modules.users.models import Department, User

SEED_VERSION = "ttm-hackathon-v1"

DEPARTMENTS = [
    {"id": "dept_hr", "name": "HR", "parent_id": None},
    {"id": "dept_aho", "name": "АХО", "parent_id": None},
    {"id": "dept_it", "name": "ИТ", "parent_id": None},
    {"id": "dept_finance", "name": "Финансы", "parent_id": None},
    {"id": "dept_legal", "name": "Юридический отдел", "parent_id": None},
    {"id": "dept_talents", "name": "Молодые таланты", "parent_id": None},
    {"id": "dept_project", "name": "Проектный офис", "parent_id": None},
]

USERS = [
    {"id": "user_admin", "name": "Светлана Орлова", "email": "admin@ttm.local", "role": "admin", "department_id": "dept_project", "telegram_id": None},
    {"id": "user_ivan", "name": "Иван Морозов", "email": "ivan@ttm.local", "role": "team_lead", "department_id": "dept_talents", "telegram_id": None},
    {"id": "user_maria", "name": "Мария Белова", "email": "maria@ttm.local", "role": "team_lead", "department_id": "dept_aho", "telegram_id": None},
    {"id": "user_olga", "name": "Ольга Кузнецова", "email": "olga@ttm.local", "role": "team_lead", "department_id": "dept_hr", "telegram_id": None},
    {"id": "user_alexey", "name": "Алексей Павлов", "email": "alexey@ttm.local", "role": "employee", "department_id": "dept_aho", "telegram_id": None},
    {"id": "user_anna", "name": "Анна Соколова", "email": "anna@ttm.local", "role": "employee", "department_id": "dept_hr", "telegram_id": None},
    {"id": "user_dmitry", "name": "Дмитрий Волков", "email": "dmitry@ttm.local", "role": "employee", "department_id": "dept_it", "telegram_id": None},
    {"id": "user_elena", "name": "Елена Новикова", "email": "elena@ttm.local", "role": "employee", "department_id": "dept_finance", "telegram_id": None},
    {"id": "user_pavel", "name": "Павел Егоров", "email": "pavel@ttm.local", "role": "employee", "department_id": "dept_legal", "telegram_id": None},
]

TASKS = [
    {
        "id": "task_year_talents",
        "title": "Развить партнерство с 5 вузами",
        "description": "Стратегическая цель направления молодых талантов на год.",
        "assignee_id": "user_ivan",
        "department_id": "dept_talents",
        "parent_task_id": None,
        "period": "year",
        "deadline": "2026-12-20",
        "priority": "high",
        "status": "in_progress",
        "created_by": "user_admin",
    },
    {
        "id": "task_q_mirea",
        "title": "Заключить соглашение с МИРЭА",
        "description": "Согласовать условия партнерства и подписать документы.",
        "assignee_id": "user_ivan",
        "department_id": "dept_talents",
        "parent_task_id": "task_year_talents",
        "period": "quarter",
        "deadline": "2026-06-30",
        "priority": "high",
        "status": "in_review",
        "created_by": "user_admin",
    },
    {
        "id": "task_month_hackathon",
        "title": "Подготовить участие в хакатоне",
        "description": "Собрать материалы, кейс, демо-сценарий и команду сопровождения.",
        "assignee_id": "user_ivan",
        "department_id": "dept_talents",
        "parent_task_id": "task_q_mirea",
        "period": "month",
        "deadline": "2026-05-31",
        "priority": "high",
        "status": "in_progress",
        "created_by": "user_ivan",
    },
    {
        "id": "task_week_case",
        "title": "Согласовать постановку кейса",
        "description": "Передать финальную формулировку кейса организаторам.",
        "assignee_id": "user_ivan",
        "department_id": "dept_talents",
        "parent_task_id": "task_month_hackathon",
        "period": "week",
        "deadline": "2026-05-24",
        "priority": "high",
        "status": "new",
        "created_by": "user_ivan",
    },
    {
        "id": "task_month_intern_places",
        "title": "Подготовить рабочие места для стажеров",
        "description": "Проверить мебель, технику и доступность переговорных.",
        "assignee_id": "user_maria",
        "department_id": "dept_aho",
        "parent_task_id": None,
        "period": "month",
        "deadline": "2026-05-28",
        "priority": "medium",
        "status": "new",
        "created_by": "user_admin",
    },
    {
        "id": "task_week_rooms",
        "title": "Проверить переговорные перед мероприятием",
        "description": "Аудит переговорных, проекторов, маркеров и навигации.",
        "assignee_id": "user_alexey",
        "department_id": "dept_aho",
        "parent_task_id": "task_month_intern_places",
        "period": "week",
        "deadline": "2026-05-23",
        "priority": "medium",
        "status": "in_progress",
        "created_by": "user_maria",
    },
    {
        "id": "task_q_onboarding",
        "title": "Обновить программу адаптации новичков",
        "description": "Пересобрать программу адаптации для молодых специалистов.",
        "assignee_id": "user_olga",
        "department_id": "dept_hr",
        "parent_task_id": None,
        "period": "quarter",
        "deadline": "2026-06-15",
        "priority": "medium",
        "status": "new",
        "created_by": "user_admin",
    },
    {
        "id": "task_month_hiring_report",
        "title": "Подготовить отчет по найму молодых специалистов",
        "description": "Собрать найм, конверсию этапов и причины отказов.",
        "assignee_id": "user_anna",
        "department_id": "dept_hr",
        "parent_task_id": "task_q_onboarding",
        "period": "month",
        "deadline": "2026-05-20",
        "priority": "medium",
        "status": "in_progress",
        "created_by": "user_olga",
    },
    {
        "id": "task_week_access",
        "title": "Проверить доступы новых сотрудников",
        "description": "Проверить учетные записи, VPN и корпоративную почту.",
        "assignee_id": "user_dmitry",
        "department_id": "dept_it",
        "parent_task_id": None,
        "period": "week",
        "deadline": "2026-05-25",
        "priority": "medium",
        "status": "in_progress",
        "created_by": "user_admin",
    },
    {
        "id": "task_month_costs",
        "title": "Подготовить отчет по затратам подразделения",
        "description": "Сверить расходы за месяц и выделить отклонения от плана.",
        "assignee_id": "user_elena",
        "department_id": "dept_finance",
        "parent_task_id": None,
        "period": "month",
        "deadline": "2026-05-10",
        "priority": "high",
        "status": "overdue",
        "created_by": "user_admin",
    },
    {
        "id": "task_week_contracts",
        "title": "Проверить шаблоны соглашений с вузами",
        "description": "Юридическая вычитка типовых документов для партнерств.",
        "assignee_id": "user_pavel",
        "department_id": "dept_legal",
        "parent_task_id": "task_q_mirea",
        "period": "week",
        "deadline": "2026-05-27",
        "priority": "medium",
        "status": "new",
        "created_by": "user_ivan",
    },
]


def _with_timestamps(item: dict, created_at: str = "2026-05-01T09:00:00") -> dict:
    if "assignee_id" in item and "collaborator_ids" not in item:
        item = {**item, "collaborator_ids": []}
    return {
        **item,
        "created_at": item.get("created_at", created_at),
        "updated_at": item.get("updated_at", created_at),
        "history": item.get("history", []),
        "seed_version": SEED_VERSION,
    }


async def seed_data():
    if settings.mock_db:
        from app.core.mock_db import mock_db

        existing = await mock_db.find_all("departments")
        if existing and existing[0].get("seed_version") == SEED_VERSION:
            return
        if existing:
            await mock_db.reset()

        for department in DEPARTMENTS:
            await mock_db.insert_one("departments", _with_timestamps(department))
        for user in USERS:
            await mock_db.insert_one("users", _with_timestamps(user))
        for task in TASKS:
            await mock_db.insert_one("tasks", _with_timestamps(task))
        return

    existing = await Department.find_all().to_list()
    if existing:
        return

    dept_map: dict[str, str] = {}
    for department in DEPARTMENTS:
        doc = Department(name=department["name"], parent_id=department["parent_id"])
        await doc.insert()
        dept_map[department["id"]] = str(doc.id)

    user_map: dict[str, str] = {}
    for user in USERS:
        doc = User(
            name=user["name"],
            email=user["email"],
            role=user["role"],
            department_id=dept_map[user["department_id"]],
            telegram_id=user["telegram_id"],
        )
        await doc.insert()
        user_map[user["id"]] = str(doc.id)

    task_map: dict[str, str] = {}
    pending = TASKS.copy()
    while pending:
        for task in pending.copy():
            parent_id = task.get("parent_task_id")
            if parent_id and parent_id not in task_map:
                continue
            doc = Task(
                title=task["title"],
                description=task["description"],
                assignee_id=user_map[task["assignee_id"]],
                collaborator_ids=[user_map[user_id] for user_id in task.get("collaborator_ids", [])],
                department_id=dept_map[task["department_id"]],
                parent_task_id=task_map.get(parent_id) if parent_id else None,
                period=task["period"],
                deadline=task["deadline"],
                priority=task["priority"],
                status=task["status"],
                created_by=user_map[task["created_by"]],
                history=[],
            )
            await doc.insert()
            task_map[task["id"]] = str(doc.id)
            pending.remove(task)

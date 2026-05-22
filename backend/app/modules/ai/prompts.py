import json

from pydantic import BaseModel


SYSTEM_PROMPT = (
    "Ты AI-помощник руководителя в TaskFlow. Отвечай только на русском языке. "
    "Используй исключительно переданный JSON-контекст: задачи, пользователей, отделы и метрики. "
    "Не выдумывай сотрудников, задачи, дедлайны и факты. Если данных нет, верни пустые списки "
    "и честное пояснение. Ответ должен быть только валидным JSON без markdown."
)


def build_messages(
    scenario: str,
    context: dict,
    response_model: type[BaseModel],
    instruction: str,
) -> list[dict[str, str]]:
    user_prompt = {
        "scenario": scenario,
        "instruction": instruction,
        "response_schema": response_model.model_json_schema(),
        "context": context,
        "strict_rules": [
            "Верни только JSON-объект.",
            "Поле status должно быть ok.",
            "Поле error должно быть null, если ответ построен успешно.",
            "ID задач и пользователей бери только из context.",
            "Если данных недостаточно, не придумывай: используй пустые массивы и короткое пояснение.",
        ],
    }
    return [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": json.dumps(user_prompt, ensure_ascii=False)},
    ]


SCENARIOS = {
    "generate-report": "Сформируй управленческую сводку по отделу за выбранный период.",
    "analyze-risks": "Найди риски невыполнения, просрочки и задачи без движения.",
    "team-summary": "Дай краткую сводку состояния задач команды.",
    "manager-tips": "Сформируй подсказки руководителю, куда смотреть в первую очередь.",
    "workload-analysis": "Проанализируй загрузку сотрудников и признаки перегруза.",
    "extract-task": "Извлеки черновик задачи из свободного текстового описания.",
    "chat": "Ответь на вопрос пользователя по текущим задачам и контексту.",
    "weekly-report": "Сгенерируй краткий отчет за неделю с фокусом на результат и риски.",
}

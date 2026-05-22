import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Container,
  Divider,
  Group,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  Textarea,
  Title,
} from "@mantine/core";
import { api } from "../shared/api/client";
import DashboardPage from "./DashboardPage";
import type { Department } from "../features/auth/departmentStore";
import type { User } from "../features/auth/types";
import type { TaskPeriod, TaskPriority } from "../features/tasks/taskStore";

type AiMode =
  | "generate-report"
  | "analyze-risks"
  | "team-summary"
  | "manager-tips"
  | "workload-analysis"
  | "extract-task"
  | "chat"
  | "weekly-report";

type Health = {
  enabled: boolean;
  provider: string;
  model: string;
  available: boolean;
  message: string;
  models: string[];
};

type AiResult = Record<string, unknown>;

type TaskDraft = AiResult & {
  title?: string;
  description?: string;
  priority?: TaskPriority;
  period?: TaskPeriod;
  deadline?: string | null;
  suggested_assignee?: Record<string, string> | null;
  suggested_department?: Record<string, string> | null;
};

const periodOptions = [
  { value: "week", label: "Неделя" },
  { value: "month", label: "Месяц" },
  { value: "quarter", label: "Квартал" },
  { value: "year", label: "Год" },
];

const actions: Array<{ mode: AiMode; title: string; text: string; accent: string }> = [
  { mode: "generate-report", title: "AI-сводка по отделу", text: "Собрать управленческую сводку за период.", accent: "teal" },
  { mode: "analyze-risks", title: "Риски невыполнения", text: "Найти просрочки, близкие дедлайны и задачи без движения.", accent: "red" },
  { mode: "team-summary", title: "Сводка команды", text: "Коротко показать состояние задач команды и ближайшие шаги.", accent: "blue" },
  { mode: "manager-tips", title: "Подсказки руководителю", text: "Подсветить задачи, людей и решения, требующие внимания.", accent: "orange" },
  { mode: "workload-analysis", title: "Перегруз сотрудников", text: "Оценить распределение задач и признаки перегруза.", accent: "grape" },
  { mode: "weekly-report", title: "Отчет за неделю", text: "Сгенерировать результаты, риски и фокус недели.", accent: "cyan" },
  { mode: "extract-task", title: "Задача из текста", text: "Разобрать поручение в черновик задачи.", accent: "lime" },
  { mode: "chat", title: "Вопрос по задачам", text: "Ответить на вопрос по текущему рабочему контексту.", accent: "dark" },
];

export default function AIPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [health, setHealth] = useState<Health | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [selectedDepartment, setSelectedDepartment] = useState<string | null>(null);
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);
  const [period, setPeriod] = useState<TaskPeriod>("week");
  const [prompt, setPrompt] = useState("");
  const [context, setContext] = useState("");
  const [loading, setLoading] = useState<AiMode | null>(null);
  const [result, setResult] = useState<AiResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<TaskDraft | null>(null);
  const [draftAssignee, setDraftAssignee] = useState<string | null>(null);
  const [draftDepartment, setDraftDepartment] = useState<string | null>(null);
  const [creatingDraft, setCreatingDraft] = useState(false);

  const departmentOptions = useMemo(() => departments.map((item) => ({ value: item.id, label: item.name })), [departments]);
  const userOptions = useMemo(() => users.map((item) => ({ value: item.id, label: item.name })), [users]);

  const loadReferenceData = async () => {
    const [{ data: departmentData }, { data: userData }] = await Promise.all([
      api.get<Department[]>("/api/departments"),
      api.get<User[]>("/api/users"),
    ]);
    setDepartments(departmentData);
    setUsers(userData);
  };

  const loadHealth = async () => {
    setHealthError(null);
    try {
      const { data } = await api.get<Health>("/api/ai/health");
      setHealth(data);
    } catch (requestError: unknown) {
      setHealth(null);
      setHealthError(readApiError(requestError, "AI-модель недоступна или отключена."));
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadReferenceData();
      void loadHealth();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const runAction = async (mode: AiMode) => {
    setLoading(mode);
    setError(null);
    setResult(null);
    if (mode !== "extract-task") setDraft(null);

    try {
      const { data } = await api.post<AiResult>(`/api/ai/${mode}`, buildPayload(mode));
      setResult(data);
      if (mode === "extract-task") {
        const nextDraft = data as TaskDraft;
        setDraft(nextDraft);
        setDraftAssignee(nextDraft.suggested_assignee?.id || null);
        setDraftDepartment(nextDraft.suggested_department?.id || selectedDepartment || null);
      }
    } catch (requestError: unknown) {
      setError(readApiError(requestError, "AI endpoint ответил ошибкой."));
    } finally {
      setLoading(null);
    }
  };

  const buildPayload = (mode: AiMode) => {
    if (mode === "generate-report") return { department_id: selectedDepartment, period };
    if (mode === "team-summary") return { team_id: selectedTeam || selectedDepartment };
    if (mode === "extract-task") return { text: prompt.trim() || "Подготовить отчет по задачам отдела до пятницы" };
    if (mode === "chat") return { message: prompt.trim(), context: context.trim() || undefined };
    return { department_id: selectedDepartment };
  };

  const createTaskFromDraft = async () => {
    if (!draft?.title || !draftAssignee || !draftDepartment) {
      setError("Для создания задачи из черновика нужны название, ответственный и отдел.");
      return;
    }

    setCreatingDraft(true);
    setError(null);
    try {
      await api.post("/api/tasks", {
        title: draft.title,
        description: draft.description || "",
        assignee_id: draftAssignee,
        collaborator_ids: [],
        department_id: draftDepartment,
        parent_task_id: null,
        period: draft.period || "week",
        deadline: draft.deadline || null,
        priority: draft.priority || "medium",
        status: "new",
      });
      setResult({ ...draft, created_task: true });
    } catch (requestError: unknown) {
      setError(readApiError(requestError, "Не удалось создать задачу из AI-черновика."));
    } finally {
      setCreatingDraft(false);
    }
  };

  return (
    <Container fluid className="page-shell">
      <section className="page-hero">
        <Group justify="space-between" align="flex-start" wrap="wrap">
          <div>
            <Badge color={health?.available ? "teal" : "orange"} variant="light" mb="md">
              Ollama API
            </Badge>
            <Title order={1}>AI-помощник руководителя</Title>
            <Text c="dimmed" size="lg" maw={780} mt="sm">
              Управленческие сценарии: риски, недельные отчеты, загрузка сотрудников, создание задач из текста и
              вопросы по текущим задачам. Backend валидирует каждый ответ по строгой JSON-схеме.
            </Text>
          </div>
          <HealthCard health={health} error={healthError} onRefresh={loadHealth} />
        </Group>
      </section>

      <Tabs defaultValue="assistant" keepMounted={false}>
        <Tabs.List mb="md">
          <Tabs.Tab value="assistant">AI-сценарии</Tabs.Tab>
          <Tabs.Tab value="analytics">Аналитика</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="assistant">
          <Stack gap="md">
            <Paper className="glass-card" radius="xl" p="lg">
              <SimpleGrid cols={{ base: 1, md: 4 }} spacing="md">
                <Select label="Отдел" placeholder="Все доступные" data={departmentOptions} value={selectedDepartment} onChange={setSelectedDepartment} clearable searchable />
                <Select label="Команда" placeholder="По отделу" data={departmentOptions} value={selectedTeam} onChange={setSelectedTeam} clearable searchable />
                <Select label="Период" data={periodOptions} value={period} onChange={(value) => value && setPeriod(value as TaskPeriod)} />
                <Button variant="light" color="teal" radius="xl" mt={25} onClick={loadHealth}>
                  Проверить модель
                </Button>
              </SimpleGrid>
            </Paper>

            <SimpleGrid cols={{ base: 1, md: 2, xl: 4 }} spacing="md">
              {actions.map((action) => (
                <Card key={action.mode} className="glass-card task-card" radius="xl" p="lg">
                  <Stack gap="md">
                    <Badge color={action.accent} variant="light" w="fit-content">
                      {action.mode}
                    </Badge>
                    <div>
                      <Text fw={900} size="lg">{action.title}</Text>
                      <Text size="sm" c="dimmed">{action.text}</Text>
                    </div>
                    <Button
                      color={action.accent}
                      variant="light"
                      radius="xl"
                      loading={loading === action.mode}
                      disabled={action.mode === "chat" && !prompt.trim()}
                      onClick={() => runAction(action.mode)}
                    >
                      Запустить
                    </Button>
                  </Stack>
                </Card>
              ))}
            </SimpleGrid>

            <Paper className="glass-card" radius="xl" p="xl">
              <Stack gap="md">
                <div>
                  <Title order={2}>Входные данные для AI</Title>
                  <Text c="dimmed">
                    Для чата это вопрос, для извлечения задачи — свободное поручение. Остальные сценарии берут задачи,
                    пользователей и метрики из backend с учетом текущей роли.
                  </Text>
                </div>
                <Textarea
                  value={prompt}
                  onChange={(event) => setPrompt(event.currentTarget.value)}
                  minRows={4}
                  placeholder="Например: какие задачи отдела могут сорвать недельный план? Или: подготовить отчет по найму до пятницы, ответственная Анна."
                />
                <Textarea
                  value={context}
                  onChange={(event) => setContext(event.currentTarget.value)}
                  minRows={2}
                  placeholder="Дополнительный контекст для чата, если нужен"
                />
              </Stack>
            </Paper>

            {error && <Alert color="red" title="AI недоступен">{error}</Alert>}
            {draft && (
              <Paper className="glass-card" radius="xl" p="xl">
                <Stack gap="md">
                  <Group justify="space-between" align="flex-start">
                    <div>
                      <Title order={2}>Черновик задачи</Title>
                      <Text c="dimmed">AI ничего не создает автоматически: проверьте поля и подтвердите создание.</Text>
                    </div>
                    <Badge color={draft.status === "fallback" ? "orange" : "teal"}>{String(draft.status || "ok")}</Badge>
                  </Group>
                  <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
                    <Paper withBorder radius="lg" p="md">
                      <Text fw={800}>{draft.title || "Без названия"}</Text>
                      <Text size="sm" c="dimmed" mt="xs">{draft.description || "Описание не распознано"}</Text>
                      <Text size="sm" mt="sm">
                        Приоритет: {draft.priority || "medium"} · Период: {draft.period || "week"} · Дедлайн: {draft.deadline || "не указан"}
                      </Text>
                    </Paper>
                    <Stack gap="sm">
                      <Select label="Ответственный" data={userOptions} value={draftAssignee} onChange={setDraftAssignee} searchable required />
                      <Select label="Отдел" data={departmentOptions} value={draftDepartment} onChange={setDraftDepartment} searchable required />
                      <Button color="teal" radius="xl" loading={creatingDraft} onClick={createTaskFromDraft}>
                        Создать задачу из черновика
                      </Button>
                    </Stack>
                  </SimpleGrid>
                </Stack>
              </Paper>
            )}
            {result && <ResultPanel result={result} />}
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="analytics">
          <DashboardPage />
        </Tabs.Panel>
      </Tabs>
    </Container>
  );
}

function HealthCard({ health, error, onRefresh }: { health: Health | null; error: string | null; onRefresh: () => void }) {
  return (
    <Paper className="glass-card" radius="xl" p="lg" miw={320}>
      <Stack gap="xs">
        <Group justify="space-between">
          <Text fw={900}>Статус модели</Text>
          <Badge color={health?.available ? "teal" : "red"}>{health?.available ? "online" : "offline"}</Badge>
        </Group>
        <Text size="sm" c="dimmed">{health ? `${health.provider} · ${health.model}` : "Проверка еще не выполнена"}</Text>
        <Text size="sm">{health?.message || error || "Нажмите проверку, чтобы увидеть состояние Ollama."}</Text>
        <Button size="xs" variant="subtle" color="teal" onClick={onRefresh}>Обновить health</Button>
      </Stack>
    </Paper>
  );
}

function ResultPanel({ result }: { result: AiResult }) {
  return (
    <Paper className="glass-card" radius="xl" p="xl">
      <Stack gap="md">
        <Group justify="space-between">
          <div>
            <Title order={2}>Ответ AI</Title>
            <Text c="dimmed">Ниже показаны короткая интерпретация и полный строгий JSON.</Text>
          </div>
          <Badge color={result.status === "fallback" ? "orange" : "teal"}>{String(result.status || "ok")}</Badge>
        </Group>
        <Text>{readSummary(result)}</Text>
        <Divider />
        <pre className="ai-json">{JSON.stringify(result, null, 2)}</pre>
      </Stack>
    </Paper>
  );
}

function readSummary(result: AiResult) {
  const fields = ["summary_text", "summary", "response", "error"];
  for (const field of fields) {
    const value = result[field];
    if (typeof value === "string" && value.trim()) return value;
  }
  return "AI вернул структурированный ответ. Детали доступны в JSON ниже.";
}

function readApiError(error: unknown, fallback: string) {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (error as { response?: { data?: { detail?: unknown } } }).response;
    if (typeof response?.data?.detail === "string") return response.data.detail;
  }
  return fallback;
}

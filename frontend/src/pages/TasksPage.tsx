import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Container,
  Group,
  Loader,
  Modal,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Tabs,
  Text,
  TextInput,
  Textarea,
  Timeline,
  Title,
  UnstyledButton,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { api } from "../shared/api/client";
import KanbanBoard from "../shared/components/KanbanBoard";
import PeriodSelector from "../shared/components/PeriodSelector";
import TaskFilters from "../shared/components/TaskFilters";
import TaskTreeView from "../shared/components/TaskTreeView";
import UserProfileDrawer from "../shared/components/UserProfileDrawer";
import { useAuthStore } from "../features/auth/authStore";
import {
  useTaskStore,
  type Task,
  type TaskPeriod,
  type TaskPriority,
  type TaskStatus,
} from "../features/tasks/taskStore";

type PeriodType = "year" | "quarter" | "month" | "week";
type TaskNode = Task & { children: TaskNode[] };

interface UserLite {
  id: string;
  name: string;
  email?: string;
  role?: string;
  department_id?: string | null;
  telegram_id?: string | null;
}

interface DepartmentLite {
  id: string;
  name: string;
}

const statusLabels: Record<TaskStatus, string> = {
  new: "Новая",
  in_progress: "В работе",
  in_review: "На согласовании",
  done: "Выполнена",
  overdue: "Просрочена",
};

const statusColors: Record<TaskStatus, string> = {
  new: "gray",
  in_progress: "teal",
  in_review: "yellow",
  done: "green",
  overdue: "red",
};

const priorityLabels: Record<TaskPriority, string> = {
  low: "Низкий",
  medium: "Средний",
  high: "Высокий",
  critical: "Критический",
};

const priorityColors: Record<TaskPriority, string> = {
  low: "gray",
  medium: "teal",
  high: "orange",
  critical: "red",
};

const periodLabels: Record<TaskPeriod, string> = {
  year: "Год",
  quarter: "Квартал",
  month: "Месяц",
  week: "Неделя",
};

const canManageTask = (role?: string) => role === "admin" || role === "team_lead";

export default function TasksPage() {
  const tasks = useTaskStore((state) => state.tasks);
  const loading = useTaskStore((state) => state.loading);
  const filters = useTaskStore((state) => state.filters);
  const fetchTasks = useTaskStore((state) => state.fetchTasks);
  const setFilters = useTaskStore((state) => state.setFilters);
  const addTask = useTaskStore((state) => state.addTask);
  const patchTask = useTaskStore((state) => state.updateTask);
  const removeTask = useTaskStore((state) => state.deleteTask);
  const user = useAuthStore((state) => state.user);
  const [createOpened, { open: openCreate, close: closeCreate }] = useDisclosure(false);
  const [detailsOpened, { open: openDetails, close: closeDetails }] = useDisclosure(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [taskHistory, setTaskHistory] = useState<Task["history"]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodType>("week");
  const [users, setUsers] = useState<UserLite[]>([]);
  const [departments, setDepartments] = useState<DepartmentLite[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserLite | null>(null);
  const [profileOpened, { open: openProfile, close: closeProfile }] = useDisclosure(false);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks, filters]);

  useEffect(() => {
    Promise.all([api.get<UserLite[]>("/api/users"), api.get<DepartmentLite[]>("/api/departments")])
      .then(([usersRes, departmentsRes]) => {
        setUsers(usersRes.data);
        setDepartments(departmentsRes.data);
      })
      .catch(() => {
        setUsers([]);
        setDepartments([]);
      });
  }, []);

  const hierarchyTasks = useMemo(() => {
    const taskMap = Object.fromEntries(tasks.map((task) => [task.id, { ...task, children: [] as TaskNode[] }]));
    const roots: TaskNode[] = [];
    Object.values(taskMap).forEach((task) => {
      if (task.parent_task_id && taskMap[task.parent_task_id]) {
        taskMap[task.parent_task_id].children.push(task);
      } else {
        roots.push(task);
      }
    });
    return roots;
  }, [tasks]);

  const userNameById = useMemo(
    () => Object.fromEntries(users.map((item) => [item.id, item.name])),
    [users]
  );

  const departmentNameById = useMemo(
    () => Object.fromEntries(departments.map((item) => [item.id, item.name])),
    [departments]
  );

  const loadHistory = async (task: Task) => {
    setSelectedTask(task);
    try {
      const { data } = await api.get<Task["history"]>(`/api/tasks/${task.id}/history`);
      setTaskHistory(data || []);
    } catch {
      setTaskHistory([]);
    }
    openDetails();
  };

  const openUserProfile = (userId: string) => {
    const profile = users.find((item) => item.id === userId);
    if (!profile) return;
    setSelectedUser(profile);
    openProfile();
  };

  const handleUpdated = (task: Task) => {
    patchTask(task.id, task);
    setSelectedTask(task);
    setTaskHistory(task.history || []);
  };

  const handleDeleted = async (task: Task) => {
    await api.delete(`/api/tasks/${task.id}`);
    removeTask(task.id);
    closeDetails();
  };

  return (
    <Container fluid className="page-shell">
      <section className="page-hero">
        <Group justify="space-between" align="flex-start" wrap="wrap">
          <div>
            <Badge color="teal" variant="light" mb="md">
              рабочая доска
            </Badge>
            <Title order={1}>Задачи, канбан и иерархия планов</Title>
            <Text c="dimmed" size="lg" maw={760} mt="sm">
              Единый экран для постановки задач, контроля статусов, комментариев и перехода между
              канбаном, списком и деревом год-квартал-месяц-неделя.
            </Text>
          </div>
          {canManageTask(user?.role) && (
            <Button size="md" radius="xl" color="teal" onClick={openCreate}>
              Создать задачу
            </Button>
          )}
        </Group>
      </section>

      {user && user.role !== "employee" && (
        <PeriodSelector
          selectedPeriod={selectedPeriod}
          onPeriodChange={setSelectedPeriod}
          onPeriodDataChange={(periods) => {
            const activePeriod = periods[0];
            setFilters({
              period: undefined,
              deadline_from: activePeriod?.start_date,
              deadline_to: activePeriod?.end_date,
            });
          }}
        />
      )}

      <TaskFilters />

      {loading ? (
        <Loader color="teal" />
      ) : (
        <Tabs defaultValue="kanban" keepMounted={false}>
          <Tabs.List mb="md">
            <Tabs.Tab value="kanban">Канбан</Tabs.Tab>
            <Tabs.Tab value="list">Список</Tabs.Tab>
            {user && user.role !== "employee" && <Tabs.Tab value="tree">Иерархия</Tabs.Tab>}
          </Tabs.List>

          <Tabs.Panel value="kanban">
            <KanbanBoard />
          </Tabs.Panel>

          <Tabs.Panel value="list">
            <TaskList
              tasks={tasks}
              userNameById={userNameById}
              departmentNameById={departmentNameById}
              onOpen={loadHistory}
              onUserOpen={openUserProfile}
            />
          </Tabs.Panel>

          {user && user.role !== "employee" && (
            <Tabs.Panel value="tree">
              {hierarchyTasks.length === 0 ? (
                <Alert color="gray" title="Нет данных">
                  Для выбранного периода пока нет задач или связей иерархии.
                </Alert>
              ) : (
                <div className="soft-table">
                  <Table striped>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>Название</Table.Th>
                        <Table.Th>Статус</Table.Th>
                        <Table.Th>Приоритет</Table.Th>
                        <Table.Th>Период</Table.Th>
                        <Table.Th>Дедлайн</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      <TaskTreeView tasks={hierarchyTasks} />
                    </Table.Tbody>
                  </Table>
                </div>
              )}
            </Tabs.Panel>
          )}
        </Tabs>
      )}

      <Modal opened={createOpened} onClose={closeCreate} title="Новая задача" size="lg" radius="xl">
        <TaskForm
          mode="create"
          users={users}
          departments={departments}
          tasks={tasks}
          selectedPeriod={selectedPeriod}
          onClose={closeCreate}
          onSubmit={(task) => {
            addTask(task);
            closeCreate();
          }}
        />
      </Modal>

      <Modal
        opened={detailsOpened}
        onClose={closeDetails}
        title={selectedTask ? `Карточка: ${selectedTask.title}` : "Карточка задачи"}
        size="xl"
        radius="xl"
      >
        {selectedTask && (
          <TaskDetails
            task={selectedTask}
            users={users}
            departments={departments}
            tasks={tasks}
            history={taskHistory || []}
            canManage={canManageTask(user?.role)}
            onUpdated={handleUpdated}
            onDeleted={handleDeleted}
          />
        )}
      </Modal>

      <UserProfileDrawer
        opened={profileOpened}
        onClose={closeProfile}
        user={selectedUser}
        tasks={tasks}
        departments={departments}
      />
    </Container>
  );
}

function TaskList({
  tasks,
  userNameById,
  departmentNameById,
  onOpen,
  onUserOpen,
}: {
  tasks: Task[];
  userNameById: Record<string, string>;
  departmentNameById: Record<string, string>;
  onOpen: (task: Task) => void;
  onUserOpen: (userId: string) => void;
}) {
  if (tasks.length === 0) {
    return (
      <Alert color="gray" title="Задач нет">
        Создайте первую задачу или измените фильтры.
      </Alert>
    );
  }

  return (
    <div className="soft-table">
      <Table striped highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Задача</Table.Th>
            <Table.Th>Статус</Table.Th>
            <Table.Th>Приоритет</Table.Th>
            <Table.Th>Ответственный</Table.Th>
            <Table.Th>Отдел</Table.Th>
            <Table.Th>Период</Table.Th>
            <Table.Th>Дедлайн</Table.Th>
            <Table.Th />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {tasks.map((task) => (
            <Table.Tr key={task.id}>
              <Table.Td>
                <Text fw={900}>{task.title}</Text>
                {task.description && (
                  <Text size="sm" c="dimmed" lineClamp={1}>
                    {task.description}
                  </Text>
                )}
              </Table.Td>
              <Table.Td>
                <Badge color={statusColors[task.status]} variant="light">
                  {statusLabels[task.status]}
                </Badge>
              </Table.Td>
              <Table.Td>
                <Badge color={priorityColors[task.priority]} variant="light">
                  {priorityLabels[task.priority]}
                </Badge>
              </Table.Td>
              <Table.Td>
                <UnstyledButton className="person-link" onClick={() => onUserOpen(task.assignee_id)}>
                  {userNameById[task.assignee_id] || task.assignee_id}
                </UnstyledButton>
              </Table.Td>
              <Table.Td>{departmentNameById[task.department_id] || task.department_id}</Table.Td>
              <Table.Td>{periodLabels[task.period]}</Table.Td>
              <Table.Td>{task.deadline || "без срока"}</Table.Td>
              <Table.Td>
                <ActionIcon variant="light" color="teal" onClick={() => onOpen(task)}>
                  ↺
                </ActionIcon>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </div>
  );
}

function TaskDetails({
  task,
  users,
  departments,
  tasks,
  history,
  canManage,
  onUpdated,
  onDeleted,
}: {
  task: Task;
  users: UserLite[];
  departments: DepartmentLite[];
  tasks: Task[];
  history: NonNullable<Task["history"]>;
  canManage: boolean;
  onUpdated: (task: Task) => void;
  onDeleted: (task: Task) => Promise<void>;
}) {
  const [comment, setComment] = useState("");
  const [commentError, setCommentError] = useState<string | null>(null);

  const addComment = async () => {
    if (!comment.trim()) return;
    setCommentError(null);
    try {
      const { data } = await api.post<Task>(`/api/tasks/${task.id}/comments`, { text: comment.trim() });
      setComment("");
      onUpdated(data);
    } catch {
      setCommentError("Не удалось добавить комментарий.");
    }
  };

  return (
    <Stack gap="xl">
      <TaskForm
        mode="edit"
        users={users}
        departments={departments}
        tasks={tasks}
        initialTask={task}
        readOnly={!canManage}
        onSubmit={onUpdated}
      />

      <Stack gap="sm">
        <Title order={4}>Комментарий</Title>
        <Textarea
          value={comment}
          onChange={(event) => setComment(event.currentTarget.value)}
          minRows={2}
          placeholder="Добавьте контекст, блокер или управленческое решение"
        />
        {commentError && <Alert color="red">{commentError}</Alert>}
        <Group justify="space-between">
          {canManage && (
            <Button color="red" variant="light" radius="xl" onClick={() => onDeleted(task)}>
              Удалить задачу
            </Button>
          )}
          <Button color="teal" radius="xl" disabled={!comment.trim()} onClick={addComment}>
            Добавить комментарий
          </Button>
        </Group>
      </Stack>

      <Stack gap="sm">
        <Title order={4}>История и комментарии</Title>
        {history.length > 0 ? (
          <Timeline active={history.length - 1} bulletSize={24} lineWidth={2}>
            {history.map((entry) => (
              <Timeline.Item key={entry.timestamp + entry.action} title={formatHistoryAction(entry.action)}>
                <Text size="sm" c="dimmed">
                  {new Date(entry.timestamp).toLocaleString("ru-RU")} · {entry.user_id}
                </Text>
                {entry.new_value && (
                  <Text size="sm">
                    {entry.old_value ? `${entry.old_value} → ` : ""}
                    {entry.new_value}
                  </Text>
                )}
              </Timeline.Item>
            ))}
          </Timeline>
        ) : (
          <Text c="dimmed">История изменений пока пустая.</Text>
        )}
      </Stack>
    </Stack>
  );
}

function TaskForm({
  mode,
  users,
  departments,
  tasks,
  selectedPeriod = "week",
  initialTask,
  readOnly = false,
  onClose,
  onSubmit,
}: {
  mode: "create" | "edit";
  users: UserLite[];
  departments: DepartmentLite[];
  tasks: Task[];
  selectedPeriod?: PeriodType;
  initialTask?: Task;
  readOnly?: boolean;
  onClose?: () => void;
  onSubmit: (task: Task) => void;
}) {
  const user = useAuthStore((state) => state.user);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [title, setTitle] = useState(initialTask?.title || "");
  const [description, setDescription] = useState(initialTask?.description || "");
  const [priority, setPriority] = useState<TaskPriority>(initialTask?.priority || "medium");
  const [status, setStatus] = useState<TaskStatus>(initialTask?.status || "new");
  const [assigneeId, setAssigneeId] = useState<string | null>(initialTask?.assignee_id || null);
  const [departmentId, setDepartmentId] = useState<string | null>(initialTask?.department_id || null);
  const [period, setPeriod] = useState<TaskPeriod>(initialTask?.period || selectedPeriod);
  const [parentTaskId, setParentTaskId] = useState<string | null>(initialTask?.parent_task_id || null);
  const [deadline, setDeadline] = useState(initialTask?.deadline || "");
  const isTeamLead = user?.role === "team_lead";
  const isAdmin = user?.role === "admin";
  const availableUsers = useMemo(
    () => (isTeamLead ? users.filter((item) => item.department_id === user?.department_id) : users),
    [isTeamLead, user?.department_id, users]
  );
  const departmentByUserId = useMemo(
    () => Object.fromEntries(users.map((item) => [item.id, item.department_id || null])),
    [users]
  );
  const effectiveDepartmentId = isTeamLead ? user?.department_id || null : departmentId;

  const handleAssigneeChange = (value: string | null) => {
    setAssigneeId(value);
    if (isTeamLead) {
      setDepartmentId(user?.department_id || null);
      return;
    }
    if (isAdmin && value) {
      const nextDepartmentId = departmentByUserId[value];
      if (nextDepartmentId) {
        setDepartmentId(nextDepartmentId);
      }
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (readOnly) return;
    if (!assigneeId || !effectiveDepartmentId || !user) {
      setFormError("Выберите ответственного и отдел.");
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const payload = {
        title,
        description,
        assignee_id: assigneeId,
        department_id: effectiveDepartmentId,
        parent_task_id: parentTaskId,
        deadline: deadline || null,
        priority,
        status,
        period,
        created_by: user.id,
      };
      const { data } = mode === "create"
        ? await api.post<Task>("/api/tasks", payload)
        : await api.put<Task>(`/api/tasks/${initialTask?.id}`, payload);
      onSubmit(data);
      onClose?.();
    } catch (error: unknown) {
      const fallback = mode === "create" ? "Не удалось создать задачу." : "Не удалось сохранить изменения.";
      const response = typeof error === "object" && error !== null && "response" in error
        ? (error as { response?: { data?: { detail?: unknown } } }).response
        : undefined;
      setFormError(typeof response?.data?.detail === "string" ? response.data.detail : fallback);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="md">
        {formError && <Alert color="red">{formError}</Alert>}
        <TextInput
          label="Название"
          placeholder="Например: согласовать постановку кейса"
          value={title}
          onChange={(event) => setTitle(event.currentTarget.value)}
          readOnly={readOnly}
          required
        />
        <Textarea
          label="Описание"
          minRows={3}
          value={description}
          onChange={(event) => setDescription(event.currentTarget.value)}
          readOnly={readOnly}
        />
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <Select
            label="Ответственный"
            data={availableUsers.map((item) => ({ value: item.id, label: item.name }))}
            value={assigneeId}
            onChange={handleAssigneeChange}
            searchable
            disabled={readOnly}
            required
          />
          <Select
            label="Отдел"
            data={departments.map((item) => ({ value: item.id, label: item.name }))}
            value={effectiveDepartmentId}
            onChange={setDepartmentId}
            searchable
            disabled={readOnly || isTeamLead}
            required
          />
          <Select
            label="Родительская задача"
            data={tasks.filter((item) => item.id !== initialTask?.id).map((item) => ({ value: item.id, label: item.title }))}
            value={parentTaskId}
            onChange={setParentTaskId}
            searchable
            clearable
            disabled={readOnly}
          />
          <Select
            label="Период"
            data={[
              { value: "year", label: "Год" },
              { value: "quarter", label: "Квартал" },
              { value: "month", label: "Месяц" },
              { value: "week", label: "Неделя" },
            ]}
            value={period}
            onChange={(value) => value && setPeriod(value as TaskPeriod)}
            disabled={readOnly}
            required
          />
          <Select
            label="Приоритет"
            data={[
              { value: "low", label: "Низкий" },
              { value: "medium", label: "Средний" },
              { value: "high", label: "Высокий" },
              { value: "critical", label: "Критический" },
            ]}
            value={priority}
            onChange={(value) => value && setPriority(value as TaskPriority)}
            disabled={readOnly}
            required
          />
          <Select
            label="Статус"
            data={[
              { value: "new", label: "Новая" },
              { value: "in_progress", label: "В работе" },
              { value: "in_review", label: "На согласовании" },
              { value: "done", label: "Выполнена" },
              { value: "overdue", label: "Просрочена" },
            ]}
            value={status}
            onChange={(value) => value && setStatus(value as TaskStatus)}
            disabled={readOnly}
            required
          />
        </SimpleGrid>
        <TextInput
          label="Дедлайн"
          type="date"
          value={deadline}
          onChange={(event) => setDeadline(event.currentTarget.value)}
          readOnly={readOnly}
        />
        {!readOnly && (
          <Group justify="flex-end">
            {onClose && (
              <Button variant="default" radius="xl" onClick={onClose}>
                Отмена
              </Button>
            )}
            <Button type="submit" radius="xl" color="teal" loading={submitting}>
              {mode === "create" ? "Создать задачу" : "Сохранить изменения"}
            </Button>
          </Group>
        )}
      </Stack>
    </form>
  );
}

function formatHistoryAction(action: string) {
  const labels: Record<string, string> = {
    created: "Создание",
    comment: "Комментарий",
    status_changed: "Смена статуса",
    title_changed: "Изменение названия",
    description_changed: "Изменение описания",
    assignee_id_changed: "Смена ответственного",
    department_id_changed: "Смена отдела",
    parent_task_id_changed: "Смена родительской задачи",
    period_changed: "Смена периода",
    deadline_changed: "Смена дедлайна",
    priority_changed: "Смена приоритета",
  };
  return labels[action] || action;
}

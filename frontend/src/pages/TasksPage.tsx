import { useEffect, useState } from "react";
import {
  Container,
  Title,
  Table,
  Badge,
  Text,
  Group,
  Button,
  Modal,
  TextInput,
  Select,
  Stack,
  Textarea,
  Loader,
  ActionIcon,
  Tooltip,
  Timeline,
  Tabs,
  Alert,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { useTaskStore, type Task } from "../features/tasks/taskStore";
import { useAuthStore } from "../features/auth/authStore";
import { api } from "../shared/api/client";
import TaskFilters from "../shared/components/TaskFilters";
import PeriodSelector from "../shared/components/PeriodSelector";
import TaskTreeView from "../shared/components/TaskTreeView";
import KanbanBoard from "../shared/components/KanbanBoard";

type PeriodType = "year" | "quarter" | "month" | "week";

const statusColors: Record<string, string> = {
  new: "gray",
  in_progress: "blue",
  in_review: "yellow",
  done: "green",
  overdue: "red",
};

const statusLabels: Record<string, string> = {
  new: "Новая",
  in_progress: "В работе",
  in_review: "На согласовании",
  done: "Выполнена",
  overdue: "Просрочена",
};

const priorityLabels: Record<string, string> = {
  low: "Низкий",
  medium: "Средний",
  high: "Высокий",
  critical: "Критический",
};

const periodLabels: Record<string, string> = {
  year: "Год",
  quarter: "Квартал",
  month: "Месяц",
  week: "Неделя",
};

type TaskNode = Task & { children: TaskNode[] };

export default function TasksPage() {
  const tasks = useTaskStore((state) => state.tasks);
  const loading = useTaskStore((state) => state.loading);
  const fetchTasks = useTaskStore((state) => state.fetchTasks);
  const filters = useTaskStore((state) => state.filters);
  const addTask = useTaskStore((state) => state.addTask);
  const user = useAuthStore((state) => state.user);
  const [opened, { open, close }] = useDisclosure(false);
  const [historyOpened, { open: openHistory, close: closeHistory }] = useDisclosure(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [taskHistory, setTaskHistory] = useState<Task["history"]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodType>("week");
  const [hierarchyTasks, setHierarchyTasks] = useState<TaskNode[]>([]);

  useEffect(() => {
    fetchTasks();
  }, [filters]);

  useEffect(() => {
    api.get<TaskNode[]>(`/api/analytics/hierarchy?period=${selectedPeriod}`)
      .then(({ data }) => setHierarchyTasks(data))
      .catch(() => setHierarchyTasks([]));
  }, [selectedPeriod]);

  const handleViewHistory = async (task: Task) => {
    setSelectedTask(task);
    try {
      const { data } = await api.get(`/api/tasks/${task.id}/history`);
      setTaskHistory(data);
      openHistory();
    } catch {
      setTaskHistory([]);
      openHistory();
    }
  };

  if (loading) {
    return (
      <Container fluid>
        <Loader />
      </Container>
    );
  }

  return (
    <Container fluid>
      <Group justify="space-between" mb="md">
        <Title order={2}>Задачи</Title>
        <Button onClick={open}>Создать задачу</Button>
      </Group>

      {user && user.role !== "employee" && (
        <PeriodSelector
          selectedPeriod={selectedPeriod}
          onPeriodChange={setSelectedPeriod}
          onPeriodDataChange={() => {}}
        />
      )}

      <TaskFilters />

      <Tabs defaultValue="kanban" mb="md">
        <Tabs.List>
          <Tabs.Tab value="kanban">Канбан</Tabs.Tab>
          <Tabs.Tab value="list">Список</Tabs.Tab>
          {user && user.role !== "employee" && <Tabs.Tab value="tree">Иерархия</Tabs.Tab>}
        </Tabs.List>

        <Tabs.Panel value="kanban" pt="md">
          <KanbanBoard />
        </Tabs.Panel>

        <Tabs.Panel value="list" pt="md">
          {tasks.length === 0 ? (
            <Text c="dimmed">Задач пока нет. Создайте первую задачу.</Text>
          ) : (
            <Table striped highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Название</Table.Th>
                  <Table.Th>Статус</Table.Th>
                  <Table.Th>Приоритет</Table.Th>
                  <Table.Th>Период</Table.Th>
                  <Table.Th>Дедлайн</Table.Th>
                  <Table.Th>Действия</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {tasks.map((task) => (
                  <Table.Tr key={task.id}>
                    <Table.Td>{task.title}</Table.Td>
                    <Table.Td>
                      <Badge color={statusColors[task.status]}>
                        {statusLabels[task.status]}
                      </Badge>
                    </Table.Td>
                    <Table.Td>{priorityLabels[task.priority]}</Table.Td>
                    <Table.Td>{periodLabels[task.period]}</Table.Td>
                    <Table.Td>{task.deadline || "—"}</Table.Td>
                    <Table.Td>
                      <Group gap="xs">
                        <Tooltip label="История">
                          <ActionIcon variant="light" onClick={() => handleViewHistory(task)}>
                            📋
                          </ActionIcon>
                        </Tooltip>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          )}
        </Tabs.Panel>

        {user && user.role !== "employee" && (
          <Tabs.Panel value="tree" pt="md">
            {hierarchyTasks.length === 0 ? (
              <Text c="dimmed">Нет задач для выбранного периода.</Text>
            ) : (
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
            )}
          </Tabs.Panel>
        )}
      </Tabs>

      <Modal opened={opened} onClose={close} title="Новая задача" size="lg">
        <TaskForm onClose={close} onSubmit={addTask} selectedPeriod={selectedPeriod} />
      </Modal>

      <Modal opened={historyOpened} onClose={closeHistory} title={`История: ${selectedTask?.title ?? "Задача"}`} size="lg">
        {taskHistory && taskHistory.length > 0 ? (
          <Timeline active={taskHistory.length - 1} bulletSize={24} lineWidth={2}>
            {taskHistory.map((entry) => (
              <Timeline.Item key={entry.timestamp + entry.action} bullet={entry.action ? entry.action[0].toUpperCase() : "?"} title={entry.action}>
                <Text size="sm" c="dimmed">
                  {new Date(entry.timestamp).toLocaleString("ru-RU")}
                </Text>
                {entry.old_value && entry.new_value && (
                  <Text size="sm">
                    {entry.old_value} → {entry.new_value}
                  </Text>
                )}
              </Timeline.Item>
            ))}
          </Timeline>
        ) : (
          <Text c="dimmed">История изменений пуста</Text>
        )}
      </Modal>
    </Container>
  );
}

function TaskForm({ onClose, onSubmit, selectedPeriod }: { onClose: () => void; onSubmit: (task: Task) => void; selectedPeriod: PeriodType }) {
  const user = useAuthStore((state) => state.user);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [priority, setPriority] = useState("medium");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    const form = e.currentTarget;
    const formData = new FormData(form);

    try {
      const newTask = {
        title: formData.get("title") as string,
        description: (formData.get("description") as string) || "",
        assignee_id: formData.get("assignee_id") as string,
        department_id: formData.get("department_id") as string,
        deadline: (formData.get("deadline") as string) || null,
        priority,
        period: selectedPeriod,
        created_by: user?.id || "",
      };

      const { data } = await api.post<Task>("/api/tasks", newTask);
      onSubmit(data);
      onClose();
    } catch {
      setFormError("Не удалось создать задачу");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Stack>
        {formError && <Alert color="red">{formError}</Alert>}
        <TextInput name="title" label="Название" required />
        <Textarea name="description" label="Описание" minRows={2} />
        <TextInput name="assignee_id" label="ID ответственного" required />
        <TextInput name="department_id" label="ID отдела" required />
        <TextInput name="deadline" label="Дедлайн" type="date" />
        <Select
          label="Приоритет"
          data={[
            { value: "low", label: "Низкий" },
            { value: "medium", label: "Средний" },
            { value: "high", label: "Высокий" },
            { value: "critical", label: "Критический" },
          ]}
          value={priority}
          onChange={(val) => val && setPriority(val)}
          required
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            Отмена
          </Button>
          <Button type="submit" loading={submitting}>
            Создать
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

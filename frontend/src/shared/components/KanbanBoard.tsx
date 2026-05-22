import { useEffect, useMemo, useState } from "react";
import { Alert, Badge, Card, Group, Paper, ScrollArea, Stack, Text, Tooltip, ActionIcon } from "@mantine/core";
import { api } from "../api/client";
import { useTaskStore, type Task, type TaskStatus } from "../../features/tasks/taskStore";

const columns: Array<{ key: TaskStatus; label: string; hint: string; color: string }> = [
  { key: "new", label: "Новые", hint: "ожидают старта", color: "gray" },
  { key: "in_progress", label: "В работе", hint: "активное исполнение", color: "teal" },
  { key: "in_review", label: "Согласование", hint: "нужна проверка", color: "yellow" },
  { key: "done", label: "Готово", hint: "закрытый объем", color: "green" },
  { key: "overdue", label: "Просрочено", hint: "риск по срокам", color: "red" },
];

const priorityLabels: Record<string, string> = {
  low: "Низкий",
  medium: "Средний",
  high: "Высокий",
  critical: "Критический",
};

const priorityColors: Record<string, string> = {
  low: "gray",
  medium: "teal",
  high: "orange",
  critical: "red",
};

interface UserLite {
  id: string;
  name: string;
}

const statusOrder = columns.map((column) => column.key);

export default function KanbanBoard() {
  const tasks = useTaskStore((state) => state.tasks);
  const updateTask = useTaskStore((state) => state.updateTask);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [users, setUsers] = useState<UserLite[]>([]);

  useEffect(() => {
    api.get<UserLite[]>("/api/users").then(({ data }) => setUsers(data)).catch(() => setUsers([]));
  }, []);

  const userNameById = useMemo(
    () => Object.fromEntries(users.map((user) => [user.id, user.name])),
    [users]
  );

  const moveTaskToStatus = async (task: Task, newStatus: TaskStatus) => {
    if (task.status === newStatus) return;

    const oldStatus = task.status;
    updateTask(task.id, { status: newStatus });
    setError(null);

    try {
      await api.put(`/api/tasks/${task.id}`, { status: newStatus });
    } catch {
      updateTask(task.id, { status: oldStatus });
      setError("Не удалось обновить статус. Изменение откатили локально.");
      window.setTimeout(() => setError(null), 3500);
    }
  };

  const handleDrop = async (newStatus: TaskStatus) => {
    if (!draggedTaskId) return;
    const task = tasks.find((item) => item.id === draggedTaskId);
    setDraggedTaskId(null);
    if (task) await moveTaskToStatus(task, newStatus);
  };

  const moveTask = async (task: Task, direction: "left" | "right") => {
    const currentIndex = statusOrder.indexOf(task.status);
    const nextIndex = direction === "right" ? currentIndex + 1 : currentIndex - 1;
    const nextStatus = statusOrder[nextIndex];
    if (nextStatus) await moveTaskToStatus(task, nextStatus);
  };

  if (tasks.length === 0) {
    return (
      <Paper className="glass-card" radius="xl" p="xl">
        <Text fw={900}>На доске пока нет задач</Text>
        <Text c="dimmed">Создайте первую задачу или сбросьте фильтры.</Text>
      </Paper>
    );
  }

  return (
    <Stack gap="md">
      {error && (
        <Alert color="red" title="Канбан не синхронизировался">
          {error}
        </Alert>
      )}

      <ScrollArea type="hover" offsetScrollbars>
        <Group gap="md" align="flex-start" wrap="nowrap" pb="sm">
          {columns.map((column) => {
            const laneTasks = tasks.filter((task) => task.status === column.key);
            const isDropTarget = Boolean(draggedTaskId);

            return (
              <Paper
                key={column.key}
                className="kanban-lane"
                p="md"
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => handleDrop(column.key)}
                style={{
                  outline: isDropTarget ? "2px dashed rgba(15, 118, 110, 0.2)" : undefined,
                  outlineOffset: -8,
                }}
              >
                <Group justify="space-between" align="flex-start" mb="md">
                  <div>
                    <Text fw={900}>{column.label}</Text>
                    <Text size="xs" c="dimmed">
                      {column.hint}
                    </Text>
                  </div>
                  <Badge color={column.color} variant="light">
                    {laneTasks.length}
                  </Badge>
                </Group>

                <Stack gap="sm">
                  {laneTasks.map((task) => (
                    <Card
                      key={task.id}
                      className="task-card"
                      withBorder
                      radius="xl"
                      p="md"
                      draggable
                      onDragStart={() => setDraggedTaskId(task.id)}
                      onDragEnd={() => setDraggedTaskId(null)}
                      style={{ cursor: "grab", opacity: draggedTaskId === task.id ? 0.55 : 1 }}
                    >
                      <Group justify="space-between" mb="sm">
                        <Badge color={priorityColors[task.priority]} variant="light">
                          {priorityLabels[task.priority]}
                        </Badge>
                        <Group gap={4}>
                          <Tooltip label="Переместить левее">
                            <ActionIcon
                              size="sm"
                              variant="subtle"
                              color="dark"
                              disabled={statusOrder.indexOf(task.status) === 0}
                              onClick={() => moveTask(task, "left")}
                            >
                              ←
                            </ActionIcon>
                          </Tooltip>
                          <Tooltip label="Переместить правее">
                            <ActionIcon
                              size="sm"
                              variant="subtle"
                              color="dark"
                              disabled={statusOrder.indexOf(task.status) === statusOrder.length - 1}
                              onClick={() => moveTask(task, "right")}
                            >
                              →
                            </ActionIcon>
                          </Tooltip>
                        </Group>
                      </Group>

                      <Text fw={900} mb={6} lineClamp={2}>
                        {task.title}
                      </Text>
                      {task.description && (
                        <Text size="sm" c="dimmed" lineClamp={2} mb="sm">
                          {task.description}
                        </Text>
                      )}
                      <Group justify="space-between" mt="sm">
                        <Text size="xs" c="dimmed">
                          {userNameById[task.assignee_id] || task.assignee_id}
                        </Text>
                        <Text size="xs" c={task.status === "overdue" ? "red" : "dimmed"}>
                          {task.deadline || "без срока"}
                        </Text>
                      </Group>
                    </Card>
                  ))}
                </Stack>
              </Paper>
            );
          })}
        </Group>
      </ScrollArea>
    </Stack>
  );
}

import { useState } from "react";
import {
  Card,
  Text,
  Badge,
  Group,
  ActionIcon,
  Tooltip,
  Paper,
  Stack,
} from "@mantine/core";
import { useTaskStore, type Task } from "../../features/tasks/taskStore";
import { api } from "../../shared/api/client";

const columns = [
  { key: "new", label: "Новые", color: "gray" },
  { key: "in_progress", label: "В работе", color: "blue" },
  { key: "in_review", label: "На согласовании", color: "yellow" },
  { key: "done", label: "Выполнены", color: "green" },
  { key: "overdue", label: "Просрочены", color: "red" },
];

const priorityColors: Record<string, string> = {
  low: "gray",
  medium: "blue",
  high: "orange",
  critical: "red",
};

const priorityLabels: Record<string, string> = {
  low: "Низкий",
  medium: "Средний",
  high: "Высокий",
  critical: "Критический",
};

const statusOrder = ["new", "in_progress", "in_review", "done", "overdue"];

export default function KanbanBoard() {
  const tasks = useTaskStore((state) => state.tasks);
  const updateTask = useTaskStore((state) => state.updateTask);
  const [draggedTask, setDraggedTask] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleDragStart = (taskId: string) => {
    setDraggedTask(taskId);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (newStatus: string) => {
    if (!draggedTask) return;
    const task = tasks.find((t) => t.id === draggedTask);
    if (task && task.status !== newStatus) {
      const oldStatus = task.status;
      updateTask(draggedTask, { status: newStatus });
      try {
        await api.put(`/api/tasks/${draggedTask}`, { status: newStatus });
      } catch {
        updateTask(draggedTask, { status: oldStatus });
        setError("Не удалось обновить статус");
        setTimeout(() => setError(null), 3000);
      }
    }
    setDraggedTask(null);
  };

  const moveTask = async (taskId: string, direction: "left" | "right") => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    const currentIndex = statusOrder.indexOf(task.status);
    const newIndex = direction === "right" ? currentIndex + 1 : currentIndex - 1;
    if (newIndex >= 0 && newIndex < statusOrder.length) {
      const newStatus = statusOrder[newIndex];
      const oldStatus = task.status;
      updateTask(taskId, { status: newStatus });
      try {
        await api.put(`/api/tasks/${taskId}`, { status: newStatus });
      } catch {
        updateTask(taskId, { status: oldStatus });
        setError("Не удалось обновить статус");
        setTimeout(() => setError(null), 3000);
      }
    }
  };

  if (tasks.length === 0) return <Text c="dimmed">Нет задач для отображения</Text>;

  return (
    <div style={{ overflowX: "auto" }}>
      {error && <Text c="red" size="sm" mb="sm">{error}</Text>}
      <Group gap="md" align="flex-start" wrap="nowrap" style={{ minWidth: "100%" }}>
        {columns.map((col) => {
          const colTasks = tasks.filter((t) => t.status === col.key);
          return (
            <Paper
              key={col.key}
              withBorder
              p="md"
              radius="md"
              style={{
                width: 280,
                minHeight: 400,
                backgroundColor: col.key === draggedTask ? "#f0f0f0" : undefined,
              }}
              onDragOver={handleDragOver}
              onDrop={() => handleDrop(col.key)}
            >
              <Group justify="space-between" mb="md">
                <Text fw={700} size="sm">
                  {col.label}
                </Text>
                <Badge color={col.color} variant="light">
                  {colTasks.length}
                </Badge>
              </Group>

              <Stack gap="sm">
                {colTasks.map((task) => (
                  <Card
                    key={task.id}
                    withBorder
                    padding="sm"
                    radius="md"
                    shadow="sm"
                    draggable
                    onDragStart={() => handleDragStart(task.id)}
                    style={{ cursor: "grab" }}
                  >
                    <Group justify="space-between" mb="xs">
                      <Badge color={priorityColors[task.priority]} size="xs">
                        {priorityLabels[task.priority]}
                      </Badge>
                      <Group gap={2}>
                        <Tooltip label="Влево">
                          <ActionIcon
                            size="xs"
                            variant="subtle"
                            disabled={statusOrder.indexOf(task.status) === 0}
                            onClick={() => moveTask(task.id, "left")}
                          >
                            ←
                          </ActionIcon>
                        </Tooltip>
                        <Tooltip label="Вправо">
                          <ActionIcon
                            size="xs"
                            variant="subtle"
                            disabled={statusOrder.indexOf(task.status) === statusOrder.length - 1}
                            onClick={() => moveTask(task.id, "right")}
                          >
                            →
                          </ActionIcon>
                        </Tooltip>
                      </Group>
                    </Group>
                    <Text size="sm" fw={500} mb="xs">
                      {task.title}
                    </Text>
                    {task.deadline && (
                      <Text size="xs" c="dimmed">
                        Дедлайн: {task.deadline}
                      </Text>
                    )}
                  </Card>
                ))}
              </Stack>
            </Paper>
          );
        })}
      </Group>
    </div>
  );
}

import { useState } from "react";
import { Table, Badge, ActionIcon, Text } from "@mantine/core";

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

interface TaskNode {
  id: string;
  title: string;
  status: string;
  priority: string;
  period: string;
  deadline: string | null;
  children: TaskNode[];
}

interface TaskTreeViewProps {
  tasks: TaskNode[];
  level?: number;
}

export default function TaskTreeView({ tasks, level = 0 }: TaskTreeViewProps) {
  return (
    <>
      {tasks.map((task) => (
        <TaskRow key={task.id} task={task} level={level} />
      ))}
    </>
  );
}

function TaskRow({ task, level }: { task: TaskNode; level: number }) {
  const [opened, setOpened] = useState(false);
  const hasChildren = task.children && task.children.length > 0;

  return (
    <>
      <Table.Tr style={{ backgroundColor: level > 0 ? "#f8f9fa" : undefined }}>
        <Table.Td style={{ paddingLeft: `${level * 24 + 12}px` }}>
          {hasChildren && (
            <ActionIcon
              variant="subtle"
              size="sm"
              onClick={() => setOpened(!opened)}
              style={{ marginRight: 4 }}
            >
              {opened ? "▼" : "▶"}
            </ActionIcon>
          )}
          {!hasChildren && <span style={{ width: 20, display: "inline-block" }} />}
          <Text size="sm" fw={level === 0 ? 600 : 400}>
            {task.title}
          </Text>
        </Table.Td>
        <Table.Td>
          <Badge color={statusColors[task.status]}>
            {statusLabels[task.status]}
          </Badge>
        </Table.Td>
        <Table.Td>{priorityLabels[task.priority]}</Table.Td>
        <Table.Td>{periodLabels[task.period]}</Table.Td>
        <Table.Td>{task.deadline || "—"}</Table.Td>
      </Table.Tr>
      {hasChildren && opened && (
        <TaskTreeView tasks={task.children} level={level + 1} />
      )}
    </>
  );
}

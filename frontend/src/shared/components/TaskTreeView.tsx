import { useState } from "react";
import { ActionIcon, Badge, Group, Table, Text } from "@mantine/core";

const statusColors: Record<string, string> = {
  new: "gray",
  in_progress: "teal",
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
  const [opened, setOpened] = useState(level < 1);
  const hasChildren = task.children && task.children.length > 0;

  return (
    <>
      <Table.Tr>
        <Table.Td style={{ paddingLeft: `${level * 28 + 16}px` }}>
          <Group gap="xs" wrap="nowrap">
            {hasChildren ? (
              <ActionIcon variant="light" color="teal" size="sm" onClick={() => setOpened(!opened)}>
                {opened ? "−" : "+"}
              </ActionIcon>
            ) : (
              <span style={{ width: 28 }} />
            )}
            <div>
              <Text size="sm" fw={level === 0 ? 900 : 600}>
                {task.title}
              </Text>
              {hasChildren && (
                <Text size="xs" c="dimmed">
                  дочерних задач: {task.children.length}
                </Text>
              )}
            </div>
          </Group>
        </Table.Td>
        <Table.Td>
          <Badge color={statusColors[task.status]} variant="light">
            {statusLabels[task.status] || task.status}
          </Badge>
        </Table.Td>
        <Table.Td>{priorityLabels[task.priority] || task.priority}</Table.Td>
        <Table.Td>{periodLabels[task.period] || task.period}</Table.Td>
        <Table.Td>{task.deadline || "без срока"}</Table.Td>
      </Table.Tr>
      {hasChildren && opened && <TaskTreeView tasks={task.children} level={level + 1} />}
    </>
  );
}

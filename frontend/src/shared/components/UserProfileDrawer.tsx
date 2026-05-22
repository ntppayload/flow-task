import { Avatar, Badge, Drawer, Group, Paper, Progress, SimpleGrid, Stack, Text, Timeline, Title } from "@mantine/core";
import type { Task } from "../../features/tasks/taskStore";

type UserProfile = {
  id: string;
  name: string;
  email?: string;
  role?: string;
  department_id?: string | null;
  telegram_id?: string | null;
};

type Department = {
  id: string;
  name: string;
};

const roleLabels: Record<string, string> = {
  employee: "Сотрудник",
  team_lead: "Руководитель команды",
  admin: "Администратор",
};

const statusLabels: Record<string, string> = {
  new: "Новая",
  in_progress: "В работе",
  in_review: "На согласовании",
  done: "Выполнена",
  overdue: "Просрочена",
};

function taskProgress(task: Task) {
  if (task.status === "done") return 100;
  if (task.status === "in_review") return 75;
  if (task.status === "in_progress") return 45;
  if (task.status === "overdue") return 25;
  return 0;
}

export default function UserProfileDrawer({
  opened,
  onClose,
  user,
  tasks,
  departments,
}: {
  opened: boolean;
  onClose: () => void;
  user: UserProfile | null;
  tasks: Task[];
  departments: Department[];
}) {
  const userTasks = user ? tasks.filter((task) => task.assignee_id === user.id || (task.collaborator_ids || []).includes(user.id)) : [];
  const activeTasks = userTasks.filter((task) => task.status !== "done");
  const doneTasks = userTasks.filter((task) => task.status === "done");
  const overdueTasks = userTasks.filter((task) => task.status === "overdue");
  const progress = userTasks.length ? Math.round((doneTasks.length / userTasks.length) * 100) : 0;
  const departmentName = departments.find((department) => department.id === user?.department_id)?.name;
  const currentProject = activeTasks[0];
  const activity = userTasks
    .flatMap((task) =>
      (task.history || []).map((entry) => ({
        ...entry,
        taskTitle: task.title,
      }))
    )
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 8);

  return (
    <Drawer opened={opened} onClose={onClose} position="right" size="lg" title="Профиль сотрудника">
      {user && (
        <Stack gap="lg">
          <Group align="flex-start">
            <Avatar color="teal" radius="xl" size={72}>
              {user.name.charAt(0)}
            </Avatar>
            <div>
              <Title order={3}>{user.name}</Title>
              <Text c="dimmed">{roleLabels[user.role || ""] || user.role || "Роль не указана"}</Text>
              <Text size="sm">{departmentName || user.department_id || "Отдел не указан"}</Text>
              <Text size="sm" c="dimmed">{user.email || "Email не указан"}</Text>
            </div>
          </Group>

          <SimpleGrid cols={{ base: 1, sm: 3 }}>
            <Paper className="glass-card" p="md" radius="lg">
              <Text size="xs" c="dimmed">Активные</Text>
              <Text fw={900} size="xl">{activeTasks.length}</Text>
            </Paper>
            <Paper className="glass-card" p="md" radius="lg">
              <Text size="xs" c="dimmed">Выполнено</Text>
              <Text fw={900} size="xl">{doneTasks.length}</Text>
            </Paper>
            <Paper className="glass-card" p="md" radius="lg">
              <Text size="xs" c="dimmed">Просрочено</Text>
              <Text fw={900} size="xl" c={overdueTasks.length ? "red" : undefined}>{overdueTasks.length}</Text>
            </Paper>
          </SimpleGrid>

          <Paper className="glass-card" p="md" radius="lg">
            <Group justify="space-between" mb="xs">
              <Text fw={800}>Успеваемость</Text>
              <Text fw={900}>{progress}%</Text>
            </Group>
            <Progress value={progress} color={progress >= 70 ? "green" : progress >= 40 ? "yellow" : "red"} radius="xl" />
          </Paper>

          <Stack gap="xs">
            <Text fw={900}>Действующий проект</Text>
            {currentProject ? (
              <Paper withBorder p="md" radius="lg">
                <Group justify="space-between">
                  <Text fw={800}>{currentProject.title}</Text>
                  <Badge color={currentProject.status === "overdue" ? "red" : "teal"} variant="light">
                    {statusLabels[currentProject.status]}
                  </Badge>
                </Group>
                <Text size="sm" c="dimmed" mt={6}>{currentProject.description || "Описание не заполнено"}</Text>
                <Text size="xs" c="dimmed" mt="sm">Дедлайн: {currentProject.deadline || "без срока"}</Text>
                <Progress value={taskProgress(currentProject)} mt="sm" radius="xl" />
              </Paper>
            ) : (
              <Text c="dimmed">Активных задач нет.</Text>
            )}
          </Stack>

          <Stack gap="xs">
            <Text fw={900}>История активности</Text>
            {activity.length ? (
              <Timeline bulletSize={20} lineWidth={2}>
                {activity.map((entry) => (
                  <Timeline.Item key={`${entry.timestamp}-${entry.taskTitle}-${entry.action}`} title={entry.taskTitle}>
                    <Text size="sm">{entry.action === "comment" ? entry.new_value : statusLabels[entry.new_value || ""] || entry.action}</Text>
                    <Text size="xs" c="dimmed">{new Date(entry.timestamp).toLocaleString("ru-RU")}</Text>
                  </Timeline.Item>
                ))}
              </Timeline>
            ) : (
              <Text c="dimmed">История пока пустая.</Text>
            )}
          </Stack>
        </Stack>
      )}
    </Drawer>
  );
}

import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Card,
  Container,
  Group,
  Loader,
  Paper,
  Progress,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Title,
} from "@mantine/core";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../shared/api/client";
import { useTaskStore, type Task } from "../features/tasks/taskStore";

const statusLabels: Record<string, string> = {
  new: "Новые",
  in_progress: "В работе",
  in_review: "На согласовании",
  done: "Готово",
  overdue: "Просрочено",
};

const statusColors: Record<string, string> = {
  new: "#7c8782",
  in_progress: "#0f766e",
  in_review: "#d99a25",
  done: "#2f9e44",
  overdue: "#c2412d",
};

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

interface Summary {
  total: number;
  by_status: Record<string, number>;
  by_department: Record<string, number>;
}

interface OverdueData {
  overdue: Task[];
  count: number;
}

interface WorkloadData {
  workload: Record<string, number>;
}

interface PlanFulfillmentData {
  by_period: Record<string, { total: number; done: number }>;
}

interface UserLite {
  id: string;
  name: string;
}

interface DepartmentLite {
  id: string;
  name: string;
}

export default function DashboardPage() {
  const tasks = useTaskStore((state) => state.tasks);
  const fetchTasks = useTaskStore((state) => state.fetchTasks);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [overdue, setOverdue] = useState<Task[]>([]);
  const [workload, setWorkload] = useState<Record<string, number>>({});
  const [planFulfillment, setPlanFulfillment] = useState<Record<string, { total: number; done: number }>>({});
  const [users, setUsers] = useState<UserLite[]>([]);
  const [departments, setDepartments] = useState<DepartmentLite[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  useEffect(() => {
    Promise.all([
      api.get<Summary>("/api/analytics/summary"),
      api.get<OverdueData>("/api/analytics/overdue"),
      api.get<WorkloadData>("/api/analytics/workload"),
      api.get<PlanFulfillmentData>("/api/analytics/plan-fulfillment"),
      api.get<UserLite[]>("/api/users"),
      api.get<DepartmentLite[]>("/api/departments"),
    ])
      .then(([summaryRes, overdueRes, workloadRes, planRes, usersRes, departmentsRes]) => {
        setSummary(summaryRes.data);
        setOverdue(overdueRes.data.overdue || []);
        setWorkload(workloadRes.data.workload || {});
        setPlanFulfillment(planRes.data.by_period || {});
        setUsers(usersRes.data);
        setDepartments(departmentsRes.data);
      })
      .catch(() => {
        setError("Не удалось загрузить данные дашборда. Проверьте backend и CORS.");
      })
      .finally(() => setLoading(false));
  }, []);

  const userNameById = useMemo(
    () => Object.fromEntries(users.map((user) => [user.id, user.name])),
    [users]
  );

  const departmentNameById = useMemo(
    () => Object.fromEntries(departments.map((department) => [department.id, department.name])),
    [departments]
  );

  const statusChartData = Object.entries(summary?.by_status || {}).map(([key, value]) => ({
    name: statusLabels[key] || key,
    value,
    color: statusColors[key] || "#7c8782",
  }));

  const departmentChartData = Object.entries(summary?.by_department || {}).map(([key, value]) => ({
    name: departmentNameById[key] || key,
    count: value,
  }));

  const workloadChartData = Object.entries(workload).map(([key, value]) => ({
    name: userNameById[key] || key,
    tasks: value,
  }));

  const periodChartData = Object.entries(planFulfillment).map(([key, value]) => ({
    name: key,
    total: value.total,
    done: value.done,
    percent: value.total > 0 ? Math.round((value.done / value.total) * 100) : 0,
  }));

  const criticalTasks = tasks
    .filter((task) => task.priority === "critical" || task.priority === "high" || task.status === "overdue")
    .slice(0, 6);

  const done = summary?.by_status?.done || 0;
  const completion = summary?.total ? Math.round((done / summary.total) * 100) : 0;

  if (loading) {
    return (
      <Container fluid className="page-shell">
        <Loader color="teal" />
      </Container>
    );
  }

  if (error) {
    return (
      <Container fluid className="page-shell">
        <Alert color="red" title="Ошибка загрузки">
          {error}
        </Alert>
      </Container>
    );
  }

  return (
    <Container fluid className="page-shell">
      <section className="page-hero">
        <Group justify="space-between" align="flex-start" wrap="wrap">
          <div>
            <Badge color="teal" variant="light" mb="md">
              обзор системы
            </Badge>
            <Title order={1}>Панель управления задачами</Title>
            <Text c="dimmed" size="lg" maw={720} mt="sm">
              Быстрый срез по статусам, загрузке команды и рискам. Сейчас это слой аналитики над API,
              позже сюда хорошо лечь AI-сводкам и управленческим рекомендациям.
            </Text>
          </div>
          <Paper className="glass-card" radius="xl" p="lg" miw={240}>
            <Text size="sm" c="dimmed">
              Выполнение плана
            </Text>
            <Group align="end" gap="xs">
              <Text size="2.4rem" fw={900} lh={1}>
                {completion}%
              </Text>
              <Text c="dimmed" mb={5}>
                готово
              </Text>
            </Group>
            <Progress value={completion} color={completion >= 75 ? "green" : "orange"} radius="xl" mt="md" />
          </Paper>
        </Group>
      </section>

      <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} spacing="md">
        {[
          ["Всего задач", summary?.total || 0, "операционный объем"],
          ["В работе", summary?.by_status?.in_progress || 0, "активное исполнение"],
          ["Выполнено", done, "закрытые задачи"],
          ["Просрочено", summary?.by_status?.overdue || 0, "требует внимания"],
        ].map(([label, value, hint]) => (
          <Card key={label} className="glass-card metric-card" radius="xl" p="lg">
            <Stack justify="space-between" h="100%">
              <div className="metric-accent" />
              <div>
                <Text c="dimmed" size="sm">
                  {hint}
                </Text>
                <Group justify="space-between" align="end">
                  <Text fw={900} size="2rem">
                    {value}
                  </Text>
                  <Text fw={800}>{label}</Text>
                </Group>
              </div>
            </Stack>
          </Card>
        ))}
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
        <Card className="glass-card" radius="xl" p="lg">
          <Title order={3} mb="md">
            Распределение по статусам
          </Title>
          <ResponsiveContainer width="100%" height={290}>
            <PieChart>
              <Pie data={statusChartData} innerRadius={64} outerRadius={104} dataKey="value" paddingAngle={4}>
                {statusChartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <Group gap="sm" mt="md">
            {statusChartData.map((entry) => (
              <Badge key={entry.name} style={{ backgroundColor: entry.color }}>
                {entry.name}: {entry.value}
              </Badge>
            ))}
          </Group>
        </Card>

        <Card className="glass-card" radius="xl" p="lg">
          <Title order={3} mb="md">
            Нагрузка по отделам
          </Title>
          <ResponsiveContainer width="100%" height={290}>
            <BarChart data={departmentChartData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#0f766e" radius={[10, 10, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, xl: 3 }} spacing="md">
        <Card className="glass-card" radius="xl" p="lg">
          <Title order={3} mb="md">
            Загрузка сотрудников
          </Title>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={workloadChartData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" allowDecimals={false} />
              <YAxis dataKey="name" type="category" width={120} />
              <Tooltip />
              <Bar dataKey="tasks" fill="#ef6a4d" radius={[0, 10, 10, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card className="glass-card" radius="xl" p="lg">
          <Title order={3} mb="md">
            Выполнение по периодам
          </Title>
          <Stack gap="md">
            {periodChartData.map((period) => (
              <div key={period.name}>
                <Group justify="space-between" mb={6}>
                  <Text fw={800}>{period.name}</Text>
                  <Text size="sm" c="dimmed">
                    {period.done}/{period.total}
                  </Text>
                </Group>
                <Progress value={period.percent} color={period.percent >= 70 ? "teal" : "orange"} radius="xl" />
              </div>
            ))}
          </Stack>
        </Card>

        <Card className="glass-card" radius="xl" p="lg">
          <Group justify="space-between" mb="md">
            <Title order={3}>Риски</Title>
            <Badge color={overdue.length ? "red" : "green"} variant="light">
              {overdue.length} просрочено
            </Badge>
          </Group>
          <Stack gap="sm">
            {criticalTasks.length === 0 && <Text c="dimmed">Критичных задач нет.</Text>}
            {criticalTasks.map((task) => (
              <Paper key={task.id} withBorder radius="lg" p="md">
                <Group justify="space-between" mb={4}>
                  <Text fw={800} lineClamp={1}>
                    {task.title}
                  </Text>
                  <Badge color={priorityColors[task.priority]}>{priorityLabels[task.priority]}</Badge>
                </Group>
                <Text size="sm" c="dimmed">
                  {userNameById[task.assignee_id] || task.assignee_id} · {task.deadline || "без дедлайна"}
                </Text>
              </Paper>
            ))}
          </Stack>
        </Card>
      </SimpleGrid>

      {overdue.length > 0 && (
        <div className="soft-table">
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Просроченная задача</Table.Th>
                <Table.Th>Ответственный</Table.Th>
                <Table.Th>Отдел</Table.Th>
                <Table.Th>Дедлайн</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {overdue.map((task) => (
                <Table.Tr key={task.id}>
                  <Table.Td>
                    <Text fw={800}>{task.title}</Text>
                  </Table.Td>
                  <Table.Td>{userNameById[task.assignee_id] || task.assignee_id}</Table.Td>
                  <Table.Td>{departmentNameById[task.department_id] || task.department_id}</Table.Td>
                  <Table.Td>
                    <Badge color="red" variant="light">
                      {task.deadline || "не указан"}
                    </Badge>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </div>
      )}
    </Container>
  );
}

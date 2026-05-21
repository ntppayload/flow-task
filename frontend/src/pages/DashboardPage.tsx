import { useEffect, useState } from "react";
import {
  Container,
  Title,
  Text,
  Card,
  SimpleGrid,
  Loader,
  Badge,
  Table,
  Group,
  Progress,
  Paper,
  Alert,
} from "@mantine/core";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { api } from "../shared/api/client";
import { useTaskStore } from "../features/tasks/taskStore";

const statusColors: Record<string, string> = {
  new: "#868e96",
  in_progress: "#228be6",
  in_review: "#fcc419",
  done: "#40c057",
  overdue: "#fa5252",
};

const statusLabels: Record<string, string> = {
  new: "Новые",
  in_progress: "В работе",
  in_review: "На согласовании",
  done: "Выполнены",
  overdue: "Просрочены",
};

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

interface Task {
  id: string;
  title: string;
  status: string;
  priority: string;
  deadline: string | null;
  assignee_id: string;
  department_id: string;
}

export default function DashboardPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [overdue, setOverdue] = useState<Task[]>([]);
  const [workload, setWorkload] = useState<Record<string, number>>({});
  const [planFulfillment, setPlanFulfillment] = useState<Record<string, { total: number; done: number }>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const tasks = useTaskStore((state) => state.tasks);
  const fetchTasks = useTaskStore((state) => state.fetchTasks);

  useEffect(() => {
    fetchTasks();
  }, []);

  useEffect(() => {
    Promise.all([
      api.get<Summary>("/api/analytics/summary"),
      api.get<OverdueData>("/api/analytics/overdue"),
      api.get<WorkloadData>("/api/analytics/workload"),
      api.get<PlanFulfillmentData>("/api/analytics/plan-fulfillment"),
    ])
      .then(([summaryRes, overdueRes, workloadRes, planRes]) => {
        setSummary(summaryRes.data);
        setOverdue(overdueRes.data.overdue || []);
        setWorkload(workloadRes.data.workload || {});
        setPlanFulfillment(planRes.data.by_period || {});
        setLoading(false);
      })
      .catch(() => {
        setError("Не удалось загрузить данные дашборда");
        setLoading(false);
      });
  }, []);

  const priorityAlerts = tasks.filter(
    (t) => t.priority === "high" || t.priority === "critical"
  );

  if (loading) {
    return (
      <Container fluid>
        <Loader />
      </Container>
    );
  }

  if (error) {
    return (
      <Container fluid>
        <Alert color="red" title="Ошибка">{error}</Alert>
      </Container>
    );
  }

  const statusChartData = Object.entries(summary?.by_status || {}).map(([key, value]) => ({
    name: statusLabels[key] || key,
    value,
    color: statusColors[key] || "#999",
  }));

  const departmentChartData = Object.entries(summary?.by_department || {}).map(([key, value]) => ({
    name: key,
    count: value,
  }));

  const workloadChartData = Object.entries(workload).map(([key, value]) => ({
    name: key,
    tasks: value,
  }));

  const periodChartData = Object.entries(planFulfillment).map(([key, value]) => ({
    name: key,
    total: value.total,
    done: value.done,
    percent: value.total > 0 ? Math.round((value.done / value.total) * 100) : 0,
  }));

  return (
    <Container fluid>
      <Title order={2} mb="md">
        Дашборд
      </Title>

      <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md" mb="xl">
        <Card shadow="sm" padding="lg" radius="md" withBorder>
          <Text c="dimmed" size="sm">Всего задач</Text>
          <Text size="xl" fw={700}>{summary?.total || 0}</Text>
        </Card>
        <Card shadow="sm" padding="lg" radius="md" withBorder>
          <Text c="dimmed" size="sm">В работе</Text>
          <Text size="xl" fw={700}>{summary?.by_status?.in_progress || 0}</Text>
        </Card>
        <Card shadow="sm" padding="lg" radius="md" withBorder>
          <Text c="dimmed" size="sm">Выполнено</Text>
          <Text size="xl" fw={700}>{summary?.by_status?.done || 0}</Text>
        </Card>
        <Card shadow="sm" padding="lg" radius="md" withBorder>
          <Text c="dimmed" size="sm">Просрочено</Text>
          <Text size="xl" fw={700} c="red">{summary?.by_status?.overdue || 0}</Text>
        </Card>
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md" mb="xl">
        <Card shadow="sm" padding="lg" radius="md" withBorder>
          <Title order={4} mb="md">По статусам</Title>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie
                data={statusChartData}
                cx="50%"
                cy="50%"
                outerRadius={80}
                dataKey="value"
                label={({ name, value }) => `${name}: ${value}`}
              >
                {statusChartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </Card>

        <Card shadow="sm" padding="lg" radius="md" withBorder>
          <Title order={4} mb="md">По отделам</Title>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={departmentChartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="count" fill="#228be6" />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </SimpleGrid>

      {priorityAlerts.length > 0 && (
        <Card shadow="sm" padding="lg" radius="md" withBorder mb="xl">
          <Title order={4} mb="md" c="red">Требуют внимания</Title>
          <Table striped>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Название</Table.Th>
                <Table.Th>Приоритет</Table.Th>
                <Table.Th>Статус</Table.Th>
                <Table.Th>Дедлайн</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {priorityAlerts.map((task) => (
                <Table.Tr key={task.id}>
                  <Table.Td>{task.title}</Table.Td>
                  <Table.Td>
                    <Badge color={priorityColors[task.priority]}>
                      {priorityLabels[task.priority]}
                    </Badge>
                  </Table.Td>
                  <Table.Td>{statusLabels[task.status] || task.status}</Table.Td>
                  <Table.Td>{task.deadline || "—"}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Card>
      )}

      {overdue.length > 0 && (
        <Card shadow="sm" padding="lg" radius="md" withBorder mb="xl">
          <Title order={4} mb="md" c="red">Просроченные задачи</Title>
          <Table striped>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Название</Table.Th>
                <Table.Th>Ответственный</Table.Th>
                <Table.Th>Дедлайн</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {overdue.map((task) => (
                <Table.Tr key={task.id}>
                  <Table.Td>{task.title}</Table.Td>
                  <Table.Td>{task.assignee_id}</Table.Td>
                  <Table.Td c="red">{task.deadline}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Card>
      )}

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md" mb="xl">
        <Card shadow="sm" padding="lg" radius="md" withBorder>
          <Title order={4} mb="md">Загрузка сотрудников</Title>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={workloadChartData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" />
              <YAxis dataKey="name" type="category" width={80} />
              <Tooltip />
              <Bar dataKey="tasks" fill="#40c057" />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card shadow="sm" padding="lg" radius="md" withBorder>
          <Title order={4} mb="md">Выполнение планов</Title>
          {periodChartData.length > 0 ? (
            periodChartData.map((period, idx) => (
              <Paper key={`${period.name}-${idx}`} withBorder p="md" mb="sm">
                <Group justify="space-between" mb="xs">
                  <Text fw={600}>{period.name}</Text>
                  <Text size="sm" c="dimmed">
                    {period.done}/{period.total} ({period.percent}%)
                  </Text>
                </Group>
                <Progress value={period.percent} size="lg" color={period.percent >= 80 ? "green" : period.percent >= 50 ? "yellow" : "red"} />
              </Paper>
            ))
          ) : (
            <Text c="dimmed">Нет данных</Text>
          )}
        </Card>
      </SimpleGrid>
    </Container>
  );
}

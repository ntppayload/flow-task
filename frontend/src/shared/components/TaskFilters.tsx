import { useEffect, useMemo, useState } from "react";
import { Badge, Button, Group, Paper, Select, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import {
  useTaskStore,
  type TaskPeriod,
  type TaskPriority,
  type TaskStatus,
} from "../../features/tasks/taskStore";
import { api } from "../api/client";

interface UserOption {
  id: string;
  name: string;
}

interface DepartmentOption {
  id: string;
  name: string;
}

const statusOptions = [
  { value: "new", label: "Новая" },
  { value: "in_progress", label: "В работе" },
  { value: "in_review", label: "На согласовании" },
  { value: "done", label: "Выполнена" },
  { value: "overdue", label: "Просрочена" },
];

const priorityOptions = [
  { value: "low", label: "Низкий" },
  { value: "medium", label: "Средний" },
  { value: "high", label: "Высокий" },
  { value: "critical", label: "Критический" },
];

const periodOptions = [
  { value: "year", label: "Год" },
  { value: "quarter", label: "Квартал" },
  { value: "month", label: "Месяц" },
  { value: "week", label: "Неделя" },
];

export default function TaskFilters() {
  const filters = useTaskStore((state) => state.filters);
  const setFilters = useTaskStore((state) => state.setFilters);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);

  useEffect(() => {
    Promise.all([api.get<UserOption[]>("/api/users"), api.get<DepartmentOption[]>("/api/departments")])
      .then(([usersRes, departmentsRes]) => {
        setUsers(usersRes.data);
        setDepartments(departmentsRes.data);
      })
      .catch(() => {
        setUsers([]);
        setDepartments([]);
      });
  }, []);

  const userOptions = useMemo(
    () => users.map((user) => ({ value: user.id, label: user.name })),
    [users]
  );

  const departmentOptions = useMemo(
    () => departments.map((department) => ({ value: department.id, label: department.name })),
    [departments]
  );

  const activeCount = Object.values(filters).filter(Boolean).length;

  const clearFilters = () => {
    setFilters({
      q: undefined,
      department: undefined,
      assignee: undefined,
      status: undefined,
      period: undefined,
      priority: undefined,
      deadline_from: undefined,
      deadline_to: undefined,
    });
  };

  return (
    <Paper className="glass-card" radius="xl" p="lg">
      <Stack gap="md">
        <Group justify="space-between">
          <div>
            <Text fw={900}>Фильтры задач</Text>
            <Text size="sm" c="dimmed">
              Поиск, отдел, ответственный, статус, период, приоритет и диапазон дедлайнов.
            </Text>
          </div>
          <Group gap="sm">
            <Badge color={activeCount ? "teal" : "gray"} variant="light">
              {activeCount ? `${activeCount} активно` : "без фильтров"}
            </Badge>
            <Button variant="light" color="dark" radius="xl" disabled={!activeCount} onClick={clearFilters}>
              Сбросить
            </Button>
          </Group>
        </Group>

        <TextInput
          label="Поиск"
          placeholder="Название или описание задачи"
          value={filters.q || ""}
          onChange={(event) => setFilters({ q: event.currentTarget.value || undefined })}
        />

        <SimpleGrid cols={{ base: 1, md: 3 }}>
          <Select
            label="Статус"
            placeholder="Все статусы"
            data={statusOptions}
            value={filters.status || null}
            onChange={(value) => setFilters({ status: (value as TaskStatus | null) || undefined })}
            clearable
          />
          <Select
            label="Приоритет"
            placeholder="Все приоритеты"
            data={priorityOptions}
            value={filters.priority || null}
            onChange={(value) => setFilters({ priority: (value as TaskPriority | null) || undefined })}
            clearable
          />
          <Select
            label="Период"
            placeholder="Любой период"
            data={periodOptions}
            value={filters.period || null}
            onChange={(value) => setFilters({ period: (value as TaskPeriod | null) || undefined })}
            clearable
          />
          <Select
            label="Отдел"
            placeholder="Все отделы"
            data={departmentOptions}
            value={filters.department || null}
            onChange={(value) => setFilters({ department: value || undefined })}
            searchable
            clearable
          />
          <Select
            label="Ответственный"
            placeholder="Все сотрудники"
            data={userOptions}
            value={filters.assignee || null}
            onChange={(value) => setFilters({ assignee: value || undefined })}
            searchable
            clearable
          />
          <Group grow align="end">
            <TextInput
              label="Дедлайн от"
              type="date"
              value={filters.deadline_from || ""}
              onChange={(event) => setFilters({ deadline_from: event.currentTarget.value || undefined })}
            />
            <TextInput
              label="до"
              type="date"
              value={filters.deadline_to || ""}
              onChange={(event) => setFilters({ deadline_to: event.currentTarget.value || undefined })}
            />
          </Group>
        </SimpleGrid>
      </Stack>
    </Paper>
  );
}

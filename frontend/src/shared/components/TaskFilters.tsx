import {
  Group,
  Select,
  Button,
  Paper,
  Stack,
} from "@mantine/core";
import { useTaskStore } from "../../features/tasks/taskStore";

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

  const clearFilters = () => {
    setFilters({ department: undefined, assignee: undefined, status: undefined, period: undefined, priority: undefined });
  };

  const hasFilters = filters.status || filters.priority || filters.period || filters.department || filters.assignee;

  return (
    <Paper withBorder p="md" mb="md">
      <Stack gap="sm">
        <Group grow>
          <Select
            label="Статус"
            placeholder="Все"
            data={statusOptions}
            value={filters.status || null}
            onChange={(val) => setFilters({ status: val || undefined })}
            clearable
          />
          <Select
            label="Приоритет"
            placeholder="Все"
            data={priorityOptions}
            value={filters.priority || null}
            onChange={(val) => setFilters({ priority: val || undefined })}
            clearable
          />
          <Select
            label="Период"
            placeholder="Все"
            data={periodOptions}
            value={filters.period || null}
            onChange={(val) => setFilters({ period: val || undefined })}
            clearable
          />
        </Group>
        {hasFilters && (
          <Group justify="flex-end">
            <Button variant="light" size="xs" onClick={clearFilters}>
              Сбросить фильтры
            </Button>
          </Group>
        )}
      </Stack>
    </Paper>
  );
}

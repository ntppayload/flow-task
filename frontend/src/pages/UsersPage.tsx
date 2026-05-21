import { useEffect, useState } from "react";
import {
  Container,
  Title,
  Table,
  Badge,
  Text,
  Button,
  Group,
  Modal,
  TextInput,
  Select,
  Stack,
  ActionIcon,
  Alert,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { useUserStore } from "../features/auth/userStore";
import { useDepartmentStore } from "../features/auth/departmentStore";
import type { User, UserRole } from "../features/auth/types";

const roleColors: Record<string, string> = {
  employee: "gray",
  team_lead: "blue",
  admin: "red",
};

const roleLabels: Record<string, string> = {
  employee: "Сотрудник",
  team_lead: "Руководитель",
  admin: "Администратор",
};

export default function UsersPage() {
  const users = useUserStore((state) => state.users);
  const loading = useUserStore((state) => state.loading);
  const fetchUsers = useUserStore((state) => state.fetchUsers);
  const deleteUser = useUserStore((state) => state.deleteUser);

  const departments = useDepartmentStore((state) => state.departments);
  const fetchDepartments = useDepartmentStore((state) => state.fetchDepartments);

  const [opened, { open, close }] = useDisclosure(false);

  useEffect(() => {
    fetchUsers();
    fetchDepartments();
  }, []);

  const getDepartmentName = (deptId: string | null) => {
    if (!deptId) return "—";
    const dept = departments.find((d) => d.id === deptId);
    return dept?.name || deptId;
  };

  return (
    <Container fluid>
      <Group justify="space-between" mb="md">
        <Title order={2}>Пользователи</Title>
        <Button onClick={open}>Добавить пользователя</Button>
      </Group>

      {loading ? (
        <Text c="dimmed">Загрузка...</Text>
      ) : users.length === 0 ? (
        <Text c="dimmed">Пользователей пока нет.</Text>
      ) : (
        <Table striped highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Имя</Table.Th>
              <Table.Th>Email</Table.Th>
              <Table.Th>Роль</Table.Th>
              <Table.Th>Отдел</Table.Th>
              <Table.Th>Действия</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {users.map((user) => (
              <Table.Tr key={user.id}>
                <Table.Td>{user.name}</Table.Td>
                <Table.Td>{user.email}</Table.Td>
                <Table.Td>
                  <Badge color={roleColors[user.role]}>
                    {roleLabels[user.role]}
                  </Badge>
                </Table.Td>
                <Table.Td>{getDepartmentName(user.department_id)}</Table.Td>
                <Table.Td>
                  <ActionIcon color="red" variant="light" onClick={() => deleteUser(user.id)}>
                    ×
                  </ActionIcon>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}

      <Modal opened={opened} onClose={close} title="Новый пользователь">
        <UserForm onClose={close} />
      </Modal>
    </Container>
  );
}

function UserForm({ onClose }: { onClose: () => void }) {
  const createUser = useUserStore((state) => state.createUser);
  const departments = useDepartmentStore((state) => state.departments);
  const [role, setRole] = useState<UserRole>("employee");
  const [department, setDepartment] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    const form = e.currentTarget;
    const formData = new FormData(form);

    try {
      await createUser({
        name: formData.get("name") as string,
        email: formData.get("email") as string,
        role,
        department_id: department,
        telegram_id: null,
      });
      onClose();
    } catch {
      setFormError("Не удалось создать пользователя");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Stack>
        {formError && <Alert color="red">{formError}</Alert>}
        <TextInput name="name" label="Имя" required />
        <TextInput name="email" label="Email" type="email" required />
        <Select
          label="Роль"
          data={[
            { value: "employee", label: "Сотрудник" },
            { value: "team_lead", label: "Руководитель" },
            { value: "admin", label: "Администратор" },
          ]}
          value={role}
          onChange={(val) => val && setRole(val as UserRole)}
          required
        />
        <Select
          label="Отдел"
          data={departments.map((d) => ({ value: d.id, label: d.name }))}
          placeholder="Выберите отдел"
          value={department}
          onChange={(val) => setDepartment(val)}
          clearable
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

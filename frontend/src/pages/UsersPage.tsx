import { useEffect, useMemo, useState } from "react";
import {
  ActionIcon,
  Alert,
  Avatar,
  Badge,
  Button,
  Container,
  Group,
  Modal,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Tabs,
  Text,
  TextInput,
  Title,
  UnstyledButton,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { api } from "../shared/api/client";
import { useDepartmentStore } from "../features/auth/departmentStore";
import { useUserStore } from "../features/auth/userStore";
import type { UserRole } from "../features/auth/types";
import type { Task } from "../features/tasks/taskStore";
import UserProfileDrawer from "../shared/components/UserProfileDrawer";

const roleColors: Record<UserRole, string> = {
  employee: "gray",
  team_lead: "teal",
  admin: "red",
};

const roleLabels: Record<UserRole, string> = {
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
  const deleteDepartment = useDepartmentStore((state) => state.deleteDepartment);
  const [opened, { open, close }] = useDisclosure(false);
  const [departmentOpened, { open: openDepartment, close: closeDepartment }] = useDisclosure(false);
  const [profileOpened, { open: openProfile, close: closeProfile }] = useDisclosure(false);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);

  useEffect(() => {
    fetchUsers();
    fetchDepartments();
  }, [fetchUsers, fetchDepartments]);

  useEffect(() => {
    api.get<Task[]>("/api/tasks").then(({ data }) => setTasks(data)).catch(() => setTasks([]));
  }, []);

  const selectedUser = users.find((user) => user.id === selectedUserId) || null;

  const departmentNameById = useMemo(
    () => Object.fromEntries(departments.map((department) => [department.id, department.name])),
    [departments]
  );

  const roleStats = useMemo(
    () =>
      users.reduce<Record<UserRole, number>>(
        (acc, user) => {
          acc[user.role] += 1;
          return acc;
        },
        { employee: 0, team_lead: 0, admin: 0 }
      ),
    [users]
  );

  return (
    <Container fluid className="page-shell">
      <section className="page-hero">
        <Group justify="space-between" align="flex-start" wrap="wrap">
          <div>
            <Badge color="teal" variant="light" mb="md">
              команда
            </Badge>
            <Title order={1}>Пользователи и роли</Title>
            <Text c="dimmed" size="lg" maw={720} mt="sm">
              Административный экран для управления тестовой командой. После внедрения настоящей
              авторизации здесь будет управление доступами, отделами и привязкой Telegram.
            </Text>
          </div>
          <Group>
            <Button color="teal" radius="xl" onClick={open}>
              Добавить пользователя
            </Button>
            <Button color="teal" variant="light" radius="xl" onClick={openDepartment}>
              Добавить отдел
            </Button>
          </Group>
        </Group>
      </section>

      <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
        {(Object.keys(roleLabels) as UserRole[]).map((role) => (
          <Paper key={role} className="glass-card" radius="xl" p="lg">
            <Group justify="space-between">
              <div>
                <Text c="dimmed" size="sm">
                  Роль
                </Text>
                <Text fw={900}>{roleLabels[role]}</Text>
              </div>
              <Badge color={roleColors[role]} size="xl" variant="light">
                {roleStats[role]}
              </Badge>
            </Group>
          </Paper>
        ))}
      </SimpleGrid>

      <Tabs defaultValue="users" keepMounted={false}>
        <Tabs.List mb="md">
          <Tabs.Tab value="users">Пользователи</Tabs.Tab>
          <Tabs.Tab value="departments">Департаменты</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="users">
      <div className="soft-table">
        {loading ? (
          <Text p="lg" c="dimmed">
            Загрузка пользователей...
          </Text>
        ) : users.length === 0 ? (
          <Alert color="gray" title="Пользователей нет">
            Добавьте первого пользователя.
          </Alert>
        ) : (
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Пользователь</Table.Th>
                <Table.Th>Email</Table.Th>
                <Table.Th>Роль</Table.Th>
                <Table.Th>Отдел</Table.Th>
                <Table.Th>Telegram</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {users.map((user) => (
                <Table.Tr key={user.id}>
                  <Table.Td>
                    <Group gap="sm">
                      <Avatar color={roleColors[user.role]} radius="xl">
                        {user.name.charAt(0)}
                      </Avatar>
                      <div>
                        <UnstyledButton
                          className="person-link"
                          onClick={() => {
                            setSelectedUserId(user.id);
                            openProfile();
                          }}
                        >
                          {user.name}
                        </UnstyledButton>
                        <Text size="xs" c="dimmed">
                          {user.id}
                        </Text>
                      </div>
                    </Group>
                  </Table.Td>
                  <Table.Td>{user.email}</Table.Td>
                  <Table.Td>
                    <Badge color={roleColors[user.role]} variant="light">
                      {roleLabels[user.role]}
                    </Badge>
                  </Table.Td>
                  <Table.Td>{user.department_id ? departmentNameById[user.department_id] || user.department_id : "без отдела"}</Table.Td>
                  <Table.Td>{user.telegram_id || "не привязан"}</Table.Td>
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
      </div>
        </Tabs.Panel>

        <Tabs.Panel value="departments">
          <div className="soft-table">
            <Table striped highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Отдел</Table.Th>
                  <Table.Th>Родительский отдел</Table.Th>
                  <Table.Th />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {departments.map((department) => (
                  <Table.Tr key={department.id}>
                    <Table.Td>
                      <Text fw={900}>{department.name}</Text>
                      <Text size="xs" c="dimmed">{department.id}</Text>
                    </Table.Td>
                    <Table.Td>{department.parent_id ? departmentNameById[department.parent_id] || department.parent_id : "нет"}</Table.Td>
                    <Table.Td>
                      <ActionIcon color="red" variant="light" onClick={() => deleteDepartment(department.id)}>
                        ×
                      </ActionIcon>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </div>
        </Tabs.Panel>
      </Tabs>

      <Modal opened={opened} onClose={close} title="Новый пользователь" radius="xl">
        <UserForm onClose={close} />
      </Modal>

      <Modal opened={departmentOpened} onClose={closeDepartment} title="Новый отдел" radius="xl">
        <DepartmentForm onClose={closeDepartment} />
      </Modal>

      <UserProfileDrawer
        opened={profileOpened}
        onClose={closeProfile}
        user={selectedUser}
        tasks={tasks}
        departments={departments}
      />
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

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    const formData = new FormData(event.currentTarget);

    try {
      await createUser({
        name: String(formData.get("name") || ""),
        email: String(formData.get("email") || ""),
        role,
        department_id: department,
        telegram_id: String(formData.get("telegram_id") || "") || null,
      });
      onClose();
    } catch {
      setFormError("Не удалось создать пользователя.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="md">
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
          onChange={(value) => value && setRole(value as UserRole)}
          required
        />
        <Select
          label="Отдел"
          data={departments.map((departmentItem) => ({ value: departmentItem.id, label: departmentItem.name }))}
          value={department}
          onChange={setDepartment}
          searchable
          clearable
        />
        <TextInput name="telegram_id" label="Telegram ID" placeholder="опционально" />
        <Group justify="flex-end">
          <Button variant="default" radius="xl" onClick={onClose}>
            Отмена
          </Button>
          <Button type="submit" color="teal" radius="xl" loading={submitting}>
            Создать
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

function DepartmentForm({ onClose }: { onClose: () => void }) {
  const createDepartment = useDepartmentStore((state) => state.createDepartment);
  const departments = useDepartmentStore((state) => state.departments);
  const [parentId, setParentId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    const formData = new FormData(event.currentTarget);
    try {
      await createDepartment({
        name: String(formData.get("name") || ""),
        parent_id: parentId || undefined,
      });
      onClose();
    } catch {
      setFormError("Не удалось создать отдел.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="md">
        {formError && <Alert color="red">{formError}</Alert>}
        <TextInput name="name" label="Название отдела" required />
        <Select
          label="Родительский отдел"
          data={departments.map((department) => ({ value: department.id, label: department.name }))}
          value={parentId}
          onChange={setParentId}
          searchable
          clearable
        />
        <Group justify="flex-end">
          <Button variant="default" radius="xl" onClick={onClose}>Отмена</Button>
          <Button type="submit" color="teal" radius="xl" loading={submitting}>Создать</Button>
        </Group>
      </Stack>
    </form>
  );
}

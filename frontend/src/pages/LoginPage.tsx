import { useEffect, useState } from "react";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Container,
  Group,
  Loader,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "../features/auth/authStore";
import { api } from "../shared/api/client";
import type { UserRole } from "../features/auth/types";

interface UserOption {
  id: string;
  name: string;
  email?: string;
  role: UserRole;
  department_id: string | null;
}

const roleLabels: Record<UserRole, string> = {
  employee: "Сотрудник",
  team_lead: "Руководитель",
  admin: "Администратор",
};

const roleColors: Record<UserRole, string> = {
  employee: "gray",
  team_lead: "teal",
  admin: "red",
};

export default function LoginPage() {
  const [users, setUsers] = useState<UserOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const login = useAuthStore((state) => state.login);
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || "/dashboard";

  useEffect(() => {
    api
      .get<UserOption[]>("/api/auth/list")
      .then(({ data }) => {
        setUsers(data);
        setLoading(false);
      })
      .catch(() => {
        setError("Не удалось получить список демо-пользователей. Проверьте, запущен ли backend.");
        setLoading(false);
      });
  }, []);

  const handleLogin = async (userId: string) => {
    setSelectedUser(userId);
    try {
      await login(userId);
      navigate(from, { replace: true });
    } catch {
      setError("Не удалось войти под выбранным пользователем.");
      setSelectedUser(null);
    }
  };

  return (
    <div className="login-shell">
      <Container size="lg" w="100%">
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="xl" verticalSpacing="xl">
          <Paper className="page-hero" p="xl">
            <Stack gap="xl" justify="space-between" h="100%">
              <div>
                <Group gap="sm" mb="xl">
                  <div className="brand-mark">TF</div>
                  <Badge color="orange" variant="light" size="lg">
                    демо-вход
                  </Badge>
                </Group>
                <Title order={1} size="3rem" lh={1.02}>
                  TaskFlow для команд, планов и управленческой ясности
                </Title>
                <Text c="dimmed" size="lg" mt="lg">
                  Сейчас авторизация работает как выбор тестового профиля. Интерфейс уже отделяет роли,
                  но production-вход нужно будет заменить на пароль, JWT и реальные права доступа.
                </Text>
              </div>

              <SimpleGrid cols={3} spacing="sm">
                {[
                  ["Роли", "3"],
                  ["API", "FastAPI"],
                  ["Данные", "Mongo/mock"],
                ].map(([label, value]) => (
                  <Card key={label} className="glass-card" radius="xl" p="md">
                    <Text size="xs" c="dimmed">
                      {label}
                    </Text>
                    <Text fw={900}>{value}</Text>
                  </Card>
                ))}
              </SimpleGrid>
            </Stack>
          </Paper>

          <Paper className="glass-card" radius="xl" p="xl">
            <Stack gap="lg">
              <div>
                <Title order={2}>Выберите профиль</Title>
                <Text c="dimmed" mt={4}>
                  Это временный сценарий для демонстрации ролей и API.
                </Text>
              </div>

              {loading && (
                <Group justify="center" py="xl">
                  <Loader color="teal" />
                </Group>
              )}

              {error && (
                <Alert color="red" title="Ошибка">
                  {error}
                </Alert>
              )}

              {!loading && users.length > 0 && (
                <Stack gap="sm">
                  {users.map((user) => (
                    <Card
                      key={user.id}
                      className="task-card"
                      withBorder
                      radius="xl"
                      p="md"
                      role="button"
                      style={{ cursor: "pointer" }}
                      onClick={() => handleLogin(user.id)}
                    >
                      <Group justify="space-between" wrap="nowrap">
                        <Group gap="md" wrap="nowrap">
                          <Avatar color={roleColors[user.role]} radius="xl">
                            {user.name.charAt(0)}
                          </Avatar>
                          <div>
                            <Text fw={900}>{user.name}</Text>
                            <Text size="sm" c="dimmed">
                              {user.email || `ID отдела: ${user.department_id || "не указан"}`}
                            </Text>
                          </div>
                        </Group>
                        <Button
                          color={roleColors[user.role]}
                          radius="xl"
                          loading={selectedUser === user.id}
                          onClick={(event) => {
                            event.stopPropagation();
                            handleLogin(user.id);
                          }}
                        >
                          {roleLabels[user.role]}
                        </Button>
                      </Group>
                    </Card>
                  ))}
                </Stack>
              )}
            </Stack>
          </Paper>
        </SimpleGrid>
      </Container>
    </div>
  );
}

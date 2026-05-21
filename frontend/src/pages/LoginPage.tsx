import { useEffect, useState } from "react";
import {
  Container,
  Title,
  Text,
  Card,
  Group,
  Button,
  Avatar,
  Badge,
  Stack,
  Loader,
  Paper,
  Alert,
} from "@mantine/core";
import { useAuthStore } from "../features/auth/authStore";
import type { UserRole } from "../features/auth/types";
import { api } from "../shared/api/client";
import { useNavigate, useLocation } from "react-router-dom";

interface UserOption {
  id: string;
  name: string;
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
  team_lead: "blue",
  admin: "red",
};

export default function LoginPage() {
  const [users, setUsers] = useState<UserOption[]>([]);
  const [loading, setLoading] = useState(true);
  const login = useAuthStore((state) => state.login);
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as any)?.from?.pathname || "/dashboard";

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get<UserOption[]>("/api/auth/list")
      .then(({ data }) => {
        setUsers(data);
        setLoading(false);
      })
      .catch(() => {
        setError("Не удалось загрузить список пользователей");
        setLoading(false);
      });
  }, []);

  const handleLogin = async (userId: string) => {
    await login(userId);
    navigate(from, { replace: true });
  };

  if (loading) {
    return (
      <Container fluid style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh" }}>
        <Loader />
      </Container>
    );
  }

  if (error) {
    return (
      <Container size="md" py="xl">
        <Alert color="red" title="Ошибка">{error}</Alert>
        <Button mt="md" onClick={() => window.location.reload()}>Повторить</Button>
      </Container>
    );
  }

  return (
    <Container size="md" py="xl">
      <Title order={1} ta="center" mb="sm">
        TaskFlow
      </Title>
      <Text c="dimmed" ta="center" mb="xl">
        Выберите пользователя для входа
      </Text>

      <Paper withBorder p="xl" radius="md">
        <Stack gap="md">
          {users.map((user) => (
            <Card
              key={user.id}
              withBorder
              padding="md"
              radius="md"
              style={{ cursor: "pointer" }}
              onClick={() => handleLogin(user.id)}
            >
              <Group>
                <Avatar size="lg" color={roleColors[user.role]}>
                  {user.name.charAt(0)}
                </Avatar>
                <div style={{ flex: 1 }}>
                  <Text fw={600}>{user.name}</Text>
                  <Text size="sm" c="dimmed">
                    {user.email}
                  </Text>
                </div>
                <Badge color={roleColors[user.role]} size="lg">
                  {roleLabels[user.role]}
                </Badge>
              </Group>
            </Card>
          ))}
        </Stack>
      </Paper>
    </Container>
  );
}

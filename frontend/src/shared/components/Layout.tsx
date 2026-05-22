import { useEffect, useState } from "react";
import {
  AppShell,
  Avatar,
  Badge,
  Burger,
  Button,
  Group,
  Menu,
  Stack,
  Text,
  ThemeIcon,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "../../features/auth/authStore";
import { api } from "../api/client";

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  created_at: string;
};

const roleLabels: Record<string, string> = {
  employee: "Сотрудник",
  team_lead: "Руководитель",
  admin: "Администратор",
};

const navItems = [
  { label: "Канбан", path: "/tasks", icon: "▦" },
  { label: "AI и аналитика", path: "/ai", icon: "✦" },
  { label: "Команда", path: "/users", icon: "◎", roles: ["admin"] },
];

export default function Layout() {
  const [opened, { toggle, close }] = useDisclosure();
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const filteredNav = navItems.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  );

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  useEffect(() => {
    if (!user) return;
    api.get<NotificationItem[]>("/api/notifications").then(({ data }) => setNotifications(data)).catch(() => setNotifications([]));
  }, [user]);

  const markNotificationRead = async (notification: NotificationItem) => {
    setNotifications((items) => items.map((item) => item.id === notification.id ? { ...item, read: true } : item));
    await api.patch(`/api/notifications/${notification.id}/read`).catch(() => undefined);
  };

  const unreadCount = notifications.filter((notification) => !notification.read).length;

  return (
    <AppShell
      className="app-frame"
      header={{ height: 72 }}
      navbar={{
        width: 292,
        breakpoint: "md",
        collapsed: { mobile: !opened },
      }}
      padding={{ base: "md", md: "xl" }}
    >
      <AppShell.Header className="app-header">
        <Group h="100%" px={{ base: "md", md: "xl" }} justify="space-between">
          <Group gap="md">
            <Burger opened={opened} onClick={toggle} hiddenFrom="md" size="sm" />
            <Group gap="sm">
              <div className="brand-mark">TF</div>
              <div>
                <Text fw={900} size="lg" lh={1}>
                  TaskFlow
                </Text>
                <Text size="xs" c="dimmed">
                  операционная система задач
                </Text>
              </div>
            </Group>
          </Group>

          {user && (
            <Group gap="sm">
              <Menu position="bottom-end" shadow="xl" width={340}>
                <Menu.Target>
                  <Button variant="light" color="teal" radius="xl">
                    Уведомления {unreadCount > 0 ? `(${unreadCount})` : ""}
                  </Button>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Label>Рабочие события</Menu.Label>
                  {notifications.length === 0 && <Menu.Item disabled>Пока нет уведомлений</Menu.Item>}
                  {notifications.slice(0, 8).map((notification) => (
                    <Menu.Item key={notification.id} onClick={() => markNotificationRead(notification)}>
                      <Text fw={notification.read ? 500 : 900}>{notification.title}</Text>
                      <Text size="xs" c="dimmed" lineClamp={2}>{notification.message}</Text>
                    </Menu.Item>
                  ))}
                </Menu.Dropdown>
              </Menu>
            <Menu position="bottom-end" shadow="xl" width={260}>
              <Menu.Target>
                <Button variant="subtle" color="dark" radius="xl" px="xs">
                  <Group gap="sm">
                    <Avatar color="teal" radius="xl">
                      {user.name.charAt(0)}
                    </Avatar>
                    <div style={{ textAlign: "left" }}>
                      <Text size="sm" fw={800} lineClamp={1}>
                        {user.name}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {roleLabels[user.role]}
                      </Text>
                    </div>
                  </Group>
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>Текущий профиль</Menu.Label>
                <Menu.Item disabled>{user.email}</Menu.Item>
                <Menu.Divider />
                <Menu.Item color="red" onClick={handleLogout}>
                  Выйти
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
            </Group>
          )}
        </Group>
      </AppShell.Header>

      <AppShell.Navbar className="app-navbar" p="lg">
        <Stack gap="lg" h="100%">
          <div>
            <Text size="xs" tt="uppercase" fw={900} c="dimmed" mb="sm">
              Рабочее пространство
            </Text>
            {filteredNav.map((item) => {
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={close}
                  className={`nav-link ${active ? "nav-link-active" : ""}`}
                >
                  <ThemeIcon variant={active ? "filled" : "light"} color="teal" radius="md">
                    {item.icon}
                  </ThemeIcon>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>

          <div style={{ marginTop: "auto" }}>
            <Stack gap="xs" className="glass-card" p="md" style={{ borderRadius: 22 }}>
              <Group justify="space-between">
                <Text size="sm" fw={900}>
                  Режим MVP
                </Text>
                <Badge color="orange" variant="light">
                  demo
                </Badge>
              </Group>
              <Text size="xs" c="dimmed">
                Интерфейс готовится под production, но backend пока использует демо-вход и mock/real режимы.
              </Text>
            </Stack>
          </div>
        </Stack>
      </AppShell.Navbar>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}

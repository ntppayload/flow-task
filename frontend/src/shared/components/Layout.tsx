import { AppShell, Group, Text, Burger, useMantineTheme, Avatar, Menu, Badge } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "../../features/auth/authStore";

const roleLabels: Record<string, string> = {
  employee: "Сотрудник",
  team_lead: "Руководитель",
  admin: "Администратор",
};

const NAV_ITEMS = [
  { label: "Дашборд", path: "/dashboard" },
  { label: "Задачи", path: "/tasks" },
  { label: "Пользователи", path: "/users", roles: ["admin"] },
  { label: "AI-помощник", path: "/ai" },
];

export default function Layout() {
  const [opened, { toggle }] = useDisclosure();
  const location = useLocation();
  const theme = useMantineTheme();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const filteredNav = NAV_ITEMS.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  );

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{ width: 240, breakpoint: "sm", collapsed: { desktop: !opened } }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group>
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" />
            <Text fw={700} size="xl" c={theme.primaryColor}>
              TaskFlow
            </Text>
          </Group>
          {user && (
            <Menu position="bottom-end">
              <Menu.Target>
                <Group gap="sm" style={{ cursor: "pointer" }}>
                  <Avatar size="sm" color={theme.primaryColor}>
                    {user.name.charAt(0)}
                  </Avatar>
                  <div>
                    <Text size="sm" fw={500} lineClamp={1}>
                      {user.name}
                    </Text>
                    <Badge size="xs" variant="light">
                      {roleLabels[user.role]}
                    </Badge>
                  </div>
                </Group>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item onClick={handleLogout}>Выйти</Menu.Item>
              </Menu.Dropdown>
            </Menu>
          )}
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="md">
        {filteredNav.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            style={{
              display: "block",
              padding: "10px 12px",
              borderRadius: "8px",
              textDecoration: "none",
              color: location.pathname === item.path ? theme.colors.blue[6] : "inherit",
              backgroundColor:
                location.pathname === item.path ? theme.colors.blue[0] : "transparent",
              fontWeight: location.pathname === item.path ? 600 : 400,
              marginBottom: "4px",
            }}
          >
            {item.label}
          </Link>
        ))}
      </AppShell.Navbar>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}

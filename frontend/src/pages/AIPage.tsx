import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Container,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  Textarea,
  Title,
} from "@mantine/core";
import { api } from "../shared/api/client";
import DashboardPage from "./DashboardPage";

type AiMode = "chat" | "risks" | "report" | "extract";

const actions: Array<{ mode: AiMode; title: string; text: string }> = [
  {
    mode: "risks",
    title: "Анализ рисков",
    text: "Найти просрочки, перегруз и задачи без движения.",
  },
  {
    mode: "report",
    title: "Сводка недели",
    text: "Собрать краткий управленческий отчет.",
  },
  {
    mode: "extract",
    title: "Задача из текста",
    text: "Разобрать свободное поручение в структуру.",
  },
];

export default function AIPage() {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState<AiMode | null>(null);
  const [result, setResult] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const runAction = async (mode: AiMode) => {
    setLoading(mode);
    setError(null);
    setResult("");

    try {
      if (mode === "risks") {
        const { data } = await api.post("/api/ai/analyze-risks", {});
        setResult(data.summary || JSON.stringify(data, null, 2));
      }

      if (mode === "report") {
        const { data } = await api.post("/api/ai/generate-report", { period: "week" });
        setResult(data.summary_text || JSON.stringify(data, null, 2));
      }

      if (mode === "extract") {
        const { data } = await api.post("/api/ai/extract-task", { text: message || "Подготовить отчет до пятницы" });
        setResult(JSON.stringify(data, null, 2));
      }

      if (mode === "chat") {
        const { data } = await api.post("/api/ai/chat", { message, context: "TaskFlow workspace" });
        setResult(data.response || JSON.stringify(data, null, 2));
      }
    } catch {
      setError("AI endpoint ответил ошибкой. Сейчас backend содержит только заглушки без подключения внешних провайдеров.");
    } finally {
      setLoading(null);
    }
  };

  return (
    <Container fluid className="page-shell">
      <section className="page-hero">
        <Group justify="space-between" align="flex-start" wrap="wrap">
          <div>
            <Badge color="orange" variant="light" mb="md">
              модуль в разработке
            </Badge>
            <Title order={1}>AI-помощник руководителя</Title>
            <Text c="dimmed" size="lg" maw={760} mt="sm">
              Интерфейс уже готов под сценарии AI: риски, отчеты, извлечение задач и чат по контексту.
              Backend пока возвращает заглушки, поэтому экран честно показывает текущее состояние.
            </Text>
          </div>
        </Group>
      </section>

      <Tabs defaultValue="analytics" keepMounted={false}>
        <Tabs.List mb="md">
          <Tabs.Tab value="analytics">Аналитика</Tabs.Tab>
          <Tabs.Tab value="assistant">AI-сценарии</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="analytics">
          <DashboardPage />
        </Tabs.Panel>

        <Tabs.Panel value="assistant">
          <Stack gap="md">
            <SimpleGrid cols={{ base: 1, md: 3 }} spacing="md">
              {actions.map((action) => (
                <Card key={action.mode} className="glass-card task-card" radius="xl" p="lg">
                  <Stack gap="md">
                    <Badge color="teal" variant="light" w="fit-content">
                      quick action
                    </Badge>
                    <div>
                      <Text fw={900} size="lg">
                        {action.title}
                      </Text>
                      <Text size="sm" c="dimmed">
                        {action.text}
                      </Text>
                    </div>
                    <Button
                      color="teal"
                      variant="light"
                      radius="xl"
                      loading={loading === action.mode}
                      onClick={() => runAction(action.mode)}
                    >
                      Запустить
                    </Button>
                  </Stack>
                </Card>
              ))}
            </SimpleGrid>

            <Paper className="glass-card" radius="xl" p="xl">
              <Stack gap="md">
                <div>
                  <Title order={2}>Чат по рабочему контексту</Title>
                  <Text c="dimmed">Позже сюда можно передавать выбранные задачи, фильтры, отдел и период.</Text>
                </div>
                <Textarea
                  value={message}
                  onChange={(event) => setMessage(event.currentTarget.value)}
                  minRows={5}
                  placeholder="Например: какие задачи отдела Backend могут сорвать квартальный план?"
                />
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">Сейчас используется `/api/ai/chat`, но реального провайдера еще нет.</Text>
                  <Button
                    color="teal"
                    radius="xl"
                    disabled={!message.trim()}
                    loading={loading === "chat"}
                    onClick={() => runAction("chat")}
                  >
                    Отправить
                  </Button>
                </Group>

                {error && (
                  <Alert color="red" title="AI недоступен">
                    {error}
                  </Alert>
                )}

                {result && (
                  <Paper withBorder radius="lg" p="md" style={{ whiteSpace: "pre-wrap" }}>
                    <Text>{result}</Text>
                  </Paper>
                )}
              </Stack>
            </Paper>
          </Stack>
        </Tabs.Panel>
      </Tabs>
    </Container>
  );
}

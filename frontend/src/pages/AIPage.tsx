import { Container, Title, Text, Card, Group, Button, Textarea } from "@mantine/core";

export default function AIPage() {
  return (
    <Container fluid>
      <Title order={2} mb="md">
        AI-помощник
      </Title>
      <Group mb="md">
        <Button variant="light">Анализ рисков</Button>
        <Button variant="light">Сгенерировать отчёт</Button>
        <Button variant="light">Создать задачу из текста</Button>
      </Group>
      <Card shadow="sm" padding="lg" radius="md" withBorder>
        <Textarea
          placeholder="Введите запрос или неструктурированное описание задачи..."
          minRows={4}
          mb="md"
        />
        <Text c="dimmed" size="sm">
          AI-модуль подключается к OpenRouter или Ollama. Настройте API-ключ в .env.
        </Text>
      </Card>
    </Container>
  );
}

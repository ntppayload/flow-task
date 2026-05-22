import { useEffect, useRef, useState } from "react";
import { Badge, Group, Paper, SegmentedControl, Text } from "@mantine/core";
import { api } from "../api/client";

type PeriodType = "year" | "quarter" | "month" | "week";

interface PeriodData {
  id: string;
  type: PeriodType;
  label: string;
  start_date: string;
  end_date: string;
}

interface PeriodSelectorProps {
  selectedPeriod: PeriodType;
  onPeriodChange: (period: PeriodType) => void;
  onPeriodDataChange: (data: PeriodData[]) => void;
}

export default function PeriodSelector({
  selectedPeriod,
  onPeriodChange,
  onPeriodDataChange,
}: PeriodSelectorProps) {
  const [periods, setPeriods] = useState<PeriodData[]>([]);
  const onPeriodDataChangeRef = useRef(onPeriodDataChange);

  useEffect(() => {
    onPeriodDataChangeRef.current = onPeriodDataChange;
  }, [onPeriodDataChange]);

  useEffect(() => {
    let active = true;
    api
      .get<PeriodData[]>(`/api/periods?type=${selectedPeriod}`)
      .then(({ data }) => {
        if (!active) return;
        setPeriods(data);
        onPeriodDataChangeRef.current(data);
      })
      .catch(() => {
        if (!active) return;
        setPeriods([]);
        onPeriodDataChangeRef.current([]);
      });

    return () => {
      active = false;
    };
  }, [selectedPeriod]);

  return (
    <Paper className="glass-card" radius="xl" p="md">
      <Group justify="space-between" wrap="wrap">
        <Group>
          <Text fw={900}>Горизонт планирования</Text>
          {periods[0] && (
            <Badge color="teal" variant="light">
              {periods[0].label}
            </Badge>
          )}
        </Group>
        <SegmentedControl
          value={selectedPeriod}
          onChange={(value) => onPeriodChange(value as PeriodType)}
          data={[
            { value: "year", label: "Год" },
            { value: "quarter", label: "Квартал" },
            { value: "month", label: "Месяц" },
            { value: "week", label: "Неделя" },
          ]}
        />
      </Group>
    </Paper>
  );
}

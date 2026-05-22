import { useEffect, useMemo, useRef, useState } from "react";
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

  const activePeriod = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return periods.find((period) => period.start_date <= today && period.end_date >= today) || periods[0];
  }, [periods]);

  useEffect(() => {
    onPeriodDataChangeRef.current(activePeriod ? [activePeriod] : []);
  }, [activePeriod]);

  return (
    <Paper className="glass-card" radius="xl" p="md">
      <Group justify="space-between" wrap="wrap">
        <Group>
          <Text fw={900}>Горизонт планирования</Text>
          {activePeriod && (
            <Badge color="teal" variant="light">
              {activePeriod.label}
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

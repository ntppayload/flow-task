import { useEffect, useState } from "react";
import { SegmentedControl, Group, Text } from "@mantine/core";
import { api } from "../../shared/api/client";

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

export default function PeriodSelector({ selectedPeriod, onPeriodChange, onPeriodDataChange }: PeriodSelectorProps) {
  const [periods, setPeriods] = useState<PeriodData[]>([]);

  useEffect(() => {
    api.get<PeriodData[]>(`/api/periods?type=${selectedPeriod}`)
      .then(({ data }) => {
        setPeriods(data);
        onPeriodDataChange(data);
      })
      .catch(() => {
        setPeriods([]);
        onPeriodDataChange([]);
      });
  }, [selectedPeriod, onPeriodDataChange]);

  return (
    <Group mb="md">
      <Text fw={500} size="sm">Период:</Text>
      <SegmentedControl
        value={selectedPeriod}
        onChange={(val) => onPeriodChange(val as PeriodType)}
        data={[
          { value: "year", label: "Год" },
          { value: "quarter", label: "Квартал" },
          { value: "month", label: "Месяц" },
          { value: "week", label: "Неделя" },
        ]}
        size="xs"
      />
      {periods.length > 0 && (
        <Text size="sm" c="dimmed">
          {periods[0].label}
        </Text>
      )}
    </Group>
  );
}

export const CIRCUMFERENCE_FIELDS = [
  { key: "chest", label: "Chest", stroke: "#60a5fa" },
  { key: "waist", label: "Waist", stroke: "#34d399" },
  { key: "arms", label: "Arms", stroke: "#fbbf24" },
  { key: "shoulder", label: "Shoulders", stroke: "#f472b6" },
  { key: "legs", label: "Legs", stroke: "#a78bfa" },
  { key: "calves", label: "Calves", stroke: "#fb7185" },
] as const;

export type CircumferenceKey = (typeof CIRCUMFERENCE_FIELDS)[number]["key"];

export type CircumferenceEntry = {
  id: number;
  date: string;
  chest: string | number | null;
  waist: string | number | null;
  arms: string | number | null;
  shoulder: string | number | null;
  legs: string | number | null;
  calves: string | number | null;
};

export function measurementNumber(value: string | number | null | undefined): number | null {
  if (value == null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function circumferenceChartRows(entries: CircumferenceEntry[]) {
  return entries.map((entry) => ({
    date: entry.date,
    chest: measurementNumber(entry.chest),
    waist: measurementNumber(entry.waist),
    arms: measurementNumber(entry.arms),
    shoulder: measurementNumber(entry.shoulder),
    legs: measurementNumber(entry.legs),
    calves: measurementNumber(entry.calves),
  }));
}

export function visibleCircumferenceFields(
  rows: ReturnType<typeof circumferenceChartRows>
) {
  return CIRCUMFERENCE_FIELDS.filter((field) => rows.some((row) => row[field.key] != null));
}

export function formatCircumference(entry: CircumferenceEntry): string {
  const parts = CIRCUMFERENCE_FIELDS.flatMap((field) => {
    const value = measurementNumber(entry[field.key]);
    return value == null ? [] : [`${field.label} ${value}`];
  });
  return parts.length ? `${parts.join(" · ")} cm` : "No measurements";
}

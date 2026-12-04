"use client";

import { useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  CIRCUMFERENCE_FIELDS,
  circumferenceChartRows,
  visibleCircumferenceFields,
  type CircumferenceEntry,
  type CircumferenceKey,
} from "../lib/measurements";

export default function CircumferenceChart({ entries }: { entries: CircumferenceEntry[] }) {
  const rows = circumferenceChartRows(entries);
  const available = visibleCircumferenceFields(rows);
  const [picked, setPicked] = useState<CircumferenceKey[]>([]);

  if (!available.length) {
    return <p className="text-sm text-zinc-300">No entries yet.</p>;
  }

  const activeKeys = picked.filter((key) => available.some((field) => field.key === key));
  const shownKeys = activeKeys.length > 0 ? activeKeys : [available[0].key];
  const shown = available.filter((field) => shownKeys.includes(field.key));

  const select = (key: CircumferenceKey) => {
    if (!shownKeys.includes(key)) {
      setPicked([...shownKeys, key]);
      return;
    }
    if (shownKeys.length > 1) {
      setPicked([key]);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Circumference series">
        {available.map((field) => {
          const on = shown.some((item) => item.key === field.key);
          return (
            <button
              key={field.key}
              type="button"
              aria-pressed={on}
              onClick={() => select(field.key)}
              className={
                on
                  ? "rounded bg-white px-3 py-1 text-sm font-medium text-brand"
                  : "rounded bg-zinc-800 px-3 py-1 text-sm text-zinc-100 hover:bg-zinc-700"
              }
            >
              {field.label}
            </button>
          );
        })}
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#3f3f46" />
            <XAxis dataKey="date" angle={-25} textAnchor="end" height={52} tick={{ fontSize: 11 }} />
            <YAxis width={36} tick={{ fontSize: 11 }} />
            <Tooltip />
            {shown.length > 1 ? <Legend /> : null}
            {shown.map((field) => (
              <Line
                key={field.key}
                type="monotone"
                dataKey={field.key}
                name={field.label}
                stroke={field.stroke}
                strokeWidth={2}
                connectNulls
                dot={{ r: 2 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

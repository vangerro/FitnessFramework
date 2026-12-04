"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { api } from "../lib/api";
import { getApiErrorMessage } from "../lib/api-error";
import { todayIsoDate } from "../lib/today";
import TextField from "./Forms/TextField";
import NumberField from "./Forms/NumberField";
import FormButton from "./Forms/FormButton";

type WeightOut = { id: number; weight: string | number; date: string };

export default function WeightSection({
  title = "Weight",
  showEntries = true,
}: {
  title?: string;
  showEntries?: boolean;
}) {
  const queryClient = useQueryClient();
  const weightsQuery = useQuery({
    queryKey: ["weight"],
    queryFn: async () => (await api.get("/weight")).data as WeightOut[],
  });

  const [weight, setWeight] = useState<number | "">("");
  const [date, setDate] = useState(todayIsoDate);

  const addMutation = useMutation({
    mutationFn: async () => {
      return (await api.post("/weight", { weight, date })).data as WeightOut;
    },
    onSuccess: () => {
      setWeight("");
      setDate(todayIsoDate());
      queryClient.invalidateQueries({ queryKey: ["weight"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/weight/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["weight"] });
    },
  });

  const chartData = useMemo(() => {
    return (weightsQuery.data ?? []).map((w) => ({
      date: w.date,
      weight: Number(w.weight),
    }));
  }, [weightsQuery.data]);
  const entries = [...(weightsQuery.data ?? [])].reverse();

  return (
    <div>
      <h2 className="mb-4 text-lg font-medium">{title}</h2>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
          <h3 className="mb-4 text-base font-medium">Add entry</h3>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              addMutation.mutate();
            }}
          >
            <NumberField
              label="Weight (kg)"
              value={weight}
              inputMode="decimal"
              step="0.1"
              min={0}
              onChange={(e) =>
                setWeight(e.target.value === "" ? "" : Number(e.target.value))
              }
              required
            />
            <TextField
              label="Date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
            <FormButton
              type="submit"
              loading={addMutation.isPending}
              disabled={weight === "" || !date}
            >
              Add
            </FormButton>
          </form>

          {addMutation.isError ? (
            <p className="mt-3 text-sm text-red-300">{getApiErrorMessage(addMutation.error)}</p>
          ) : null}
        </div>

        <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
          <h3 className="mb-4 text-base font-medium">Chart</h3>
          {weightsQuery.isLoading ? (
            <p className="text-sm text-zinc-300">Loading...</p>
          ) : weightsQuery.error ? (
            <p className="text-sm text-red-300">
              {String(
                (weightsQuery.error as any)?.response?.data?.detail ??
                  "Failed to load"
              )}
            </p>
          ) : chartData.length ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#3f3f46" />
                  <XAxis dataKey="date" angle={-25} textAnchor="end" height={52} tick={{ fontSize: 11 }} />
                  <YAxis />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="weight"
                    stroke="#60a5fa"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-zinc-300">No weight entries yet.</p>
          )}
        </div>
      </div>

      {showEntries ? (
        <div className="mt-6 rounded border border-zinc-800 bg-zinc-900 p-4">
          <h3 className="mb-4 text-base font-medium">Entries</h3>
          {weightsQuery.isLoading ? (
            <p className="text-sm text-zinc-300">Loading...</p>
          ) : entries.length ? (
            <div className="space-y-2">
              {entries.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between rounded border border-zinc-800 bg-zinc-950 px-3 py-2"
                >
                  <p className="text-sm text-zinc-200">{w.date}</p>
                  <div className="flex items-center gap-3">
                    <p className="font-medium">{w.weight} kg</p>
                    <button
                      type="button"
                      className="text-sm text-red-300 hover:text-red-200"
                      disabled={deleteMutation.isPending}
                      onClick={() => {
                        if (!window.confirm("Delete this weight entry?")) return;
                        deleteMutation.mutate(w.id);
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-zinc-300">No entries yet.</p>
          )}
          {deleteMutation.isError ? (
            <p className="mt-3 text-sm text-red-300">{getApiErrorMessage(deleteMutation.error)}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}


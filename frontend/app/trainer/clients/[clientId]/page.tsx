"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import CircumferenceChart from "../../../../components/CircumferenceChart";

import WeekReviewCard from "../../../../components/plans/WeekReviewCard";
import TrainerRoute from "../../../../components/TrainerRoute";
import { api } from "../../../../lib/api";
import type { CircumferenceEntry } from "../../../../lib/measurements";
import { formatSets, type PlanDetail, type WeekReview } from "../../../../components/plans/types";

type ClientDetailOut = {
  client_id: number;
  email: string;
  display_name: string | null;
  height_cm: number | null;
  age: number | null;
  link_status: string;
  linked_at: string | null;
};

type WeightOut = { id: number; weight: string | number; date: string };

function bmiFromKgAndCm(weightKg: number, heightCm: number): number {
  const hM = heightCm / 100;
  if (hM <= 0) return NaN;
  return weightKg / (hM * hM);
}

export default function TrainerClientPage() {
  return (
    <TrainerRoute>
      <TrainerClientContent />
    </TrainerRoute>
  );
}

function TrainerClientContent() {
  const params = useParams<{ clientId: string }>();
  const clientId = Number(params.clientId);

  const detailQuery = useQuery({
    queryKey: ["trainer", "clients", clientId],
    queryFn: async () =>
      (await api.get(`/trainer/clients/${clientId}`)).data as ClientDetailOut,
    enabled: Number.isFinite(clientId),
  });

  const weightsQuery = useQuery({
    queryKey: ["trainer", "clients", clientId, "weight"],
    queryFn: async () =>
      (await api.get(`/trainer/clients/${clientId}/weight`)).data as WeightOut[],
    enabled: Number.isFinite(clientId),
  });

  const measurementsQuery = useQuery({
    queryKey: ["trainer", "clients", clientId, "measurements"],
    queryFn: async () =>
      (await api.get(`/trainer/clients/${clientId}/measurements`)).data as CircumferenceEntry[],
    enabled: Number.isFinite(clientId),
  });

  const plansQuery = useQuery({
    queryKey: ["trainer", "clients", clientId, "plans"],
    queryFn: async () =>
      (await api.get(`/trainer/clients/${clientId}/plans`)).data as PlanDetail[],
    enabled: Number.isFinite(clientId),
  });

  const reviewQuery = useQuery({
    queryKey: ["trainer", "clients", clientId, "review"],
    queryFn: async () =>
      (await api.get(`/trainer/clients/${clientId}/review`)).data as WeekReview,
    enabled: Number.isFinite(clientId),
  });

  const chartData = useMemo(() => {
    return (weightsQuery.data ?? []).map((w) => ({
      date: w.date,
      weight: Number(w.weight),
    }));
  }, [weightsQuery.data]);

  const weightStats = useMemo(() => {
    const vals = chartData.map((d) => d.weight).filter((x) => Number.isFinite(x));
    if (!vals.length) return null;
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const delta = vals[vals.length - 1] - vals[0];
    return { min, max, delta };
  }, [chartData]);

  const latestWeight = useMemo(() => {
    const items = weightsQuery.data ?? [];
    return items.length ? items[items.length - 1] : null;
  }, [weightsQuery.data]);

  const bmi = useMemo(() => {
    const h = detailQuery.data?.height_cm;
    const w = latestWeight ? Number(latestWeight.weight) : NaN;
    if (h == null || h <= 0 || !Number.isFinite(w) || w <= 0) return null;
    return bmiFromKgAndCm(w, h);
  }, [detailQuery.data?.height_cm, latestWeight]);

  const title = detailQuery.data?.display_name ?? detailQuery.data?.email ?? "Client";

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <Link href="/trainer" className="text-sm text-zinc-300 hover:text-white">
          Back to trainer
        </Link>
      </div>

      {detailQuery.error ? (
        <p className="mb-6 text-sm text-red-300">
          {String((detailQuery.error as any)?.response?.data?.detail ?? "Failed to load client")}
        </p>
      ) : null}

      {detailQuery.data ? (
        <div className="mb-6 rounded border border-zinc-800 bg-zinc-900 p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm text-zinc-300">Email</p>
              <p className="text-sm text-zinc-100">{detailQuery.data.email}</p>
            </div>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <div>
                <p className="text-xs text-zinc-400">BMI</p>
                <p className="text-lg font-semibold">
                  {bmi != null && Number.isFinite(bmi) ? bmi.toFixed(1) : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Height</p>
                <p className="text-lg font-semibold">
                  {detailQuery.data.height_cm != null ? `${detailQuery.data.height_cm} cm` : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Age</p>
                <p className="text-lg font-semibold">
                  {detailQuery.data.age != null ? detailQuery.data.age : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Linked since</p>
                <p className="text-sm text-zinc-200">
                  {detailQuery.data.linked_at ? new Date(detailQuery.data.linked_at).toLocaleDateString() : "—"}
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
          <h2 className="mb-4 text-lg font-medium">Weight</h2>
          {weightsQuery.isLoading ? (
            <p className="text-sm text-zinc-300">Loading...</p>
          ) : weightsQuery.error ? (
            <p className="text-sm text-red-300">
              {String((weightsQuery.error as any)?.response?.data?.detail ?? "Failed to load")}
            </p>
          ) : chartData.length ? (
            <div className="space-y-3">
              {weightStats ? (
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded border border-zinc-800 bg-zinc-950 p-3">
                    <p className="text-xs text-zinc-400">Min</p>
                    <p className="text-lg font-semibold">{weightStats.min.toFixed(1)} kg</p>
                  </div>
                  <div className="rounded border border-zinc-800 bg-zinc-950 p-3">
                    <p className="text-xs text-zinc-400">Max</p>
                    <p className="text-lg font-semibold">{weightStats.max.toFixed(1)} kg</p>
                  </div>
                  <div className="rounded border border-zinc-800 bg-zinc-950 p-3">
                    <p className="text-xs text-zinc-400">Δ</p>
                    <p className="text-lg font-semibold">{weightStats.delta.toFixed(1)} kg</p>
                  </div>
                </div>
              ) : null}

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ left: 8, right: 8, top: 8, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#3f3f46" />
                    <XAxis dataKey="date" angle={-25} textAnchor="end" height={50} />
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
            </div>
          ) : (
            <p className="text-sm text-zinc-300">No weight entries yet.</p>
          )}
        </div>

        <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
          <h2 className="mb-4 text-lg font-medium">Circumference</h2>
          {measurementsQuery.isLoading ? (
            <p className="text-sm text-zinc-300">Loading...</p>
          ) : measurementsQuery.error ? (
            <p className="text-sm text-red-300">
              {String((measurementsQuery.error as any)?.response?.data?.detail ?? "Failed to load")}
            </p>
          ) : (
            <CircumferenceChart entries={measurementsQuery.data ?? []} />
          )}
        </div>
      </div>

      <div className="mt-6 space-y-6">
        <WeekReviewCard
          review={reviewQuery.data}
          isLoading={reviewQuery.isLoading}
          error={reviewQuery.error}
        />
        <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
          <h2 className="mb-4 text-lg font-medium">Plans</h2>
          {plansQuery.isLoading ? (
            <p className="text-sm text-zinc-300">Loading...</p>
          ) : plansQuery.error ? (
            <p className="text-sm text-red-300">
              {String((plansQuery.error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail ?? "Failed to load")}
            </p>
          ) : plansQuery.data?.length ? (
            <div className="space-y-4">
              {plansQuery.data.map((plan) => (
                <div key={plan.id} className="rounded border border-zinc-800 bg-zinc-950 p-3">
                  <p className="text-sm font-medium text-zinc-100">{plan.name}</p>
                  <div className="mt-3 space-y-3">
                    {plan.days.map((day) => (
                      <div key={day.id}>
                        <p className="text-sm text-zinc-200">
                          Day {day.day_number}: {day.name}
                        </p>
                        {day.exercises.map((exercise) => (
                          <p key={exercise.id} className="text-sm text-zinc-400">
                            {exercise.name}: {formatSets(exercise.sets)}
                          </p>
                        ))}
                        {day.sessions[0] ? (
                          <p className="text-xs text-zinc-500">
                            Last log {day.sessions[0].date}
                            {": "}
                            {day.sessions[0].exercises
                              .map((exercise) => `${exercise.name} ${formatSets(exercise.sets)}`)
                              .join(" · ")}
                          </p>
                        ) : (
                          <p className="text-xs text-zinc-500">Not logged yet.</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-zinc-300">No plans yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}


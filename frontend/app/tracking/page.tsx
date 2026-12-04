"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import MeasurementsSection from "../../components/MeasurementsSection";
import ProtectedRoute from "../../components/ProtectedRoute";
import WeightSection from "../../components/WeightSection";
import { api } from "../../lib/api";

type WeightOut = { id: number; weight: string | number; date: string };
type UserMe = {
  height_cm: number | null;
  age: number | null;
};

function bmiFromKgAndCm(weightKg: number, heightCm: number): number {
  const hM = heightCm / 100;
  if (hM <= 0) return NaN;
  return weightKg / (hM * hM);
}

export default function TrackingPage() {
  return (
    <ProtectedRoute>
      <TrackingContent />
    </ProtectedRoute>
  );
}

function TrackingContent() {
  const weightsQuery = useQuery({
    queryKey: ["weight"],
    queryFn: async () => (await api.get("/weight")).data as WeightOut[],
  });
  const meQuery = useQuery({
    queryKey: ["users", "me"],
    queryFn: async () => (await api.get("/users/me")).data as UserMe,
  });

  const latestWeight = useMemo(() => {
    const items = weightsQuery.data ?? [];
    return items.length ? items[items.length - 1] : null;
  }, [weightsQuery.data]);

  const bmi = useMemo(() => {
    const height = meQuery.data?.height_cm;
    const weight = latestWeight ? Number(latestWeight.weight) : NaN;
    if (height == null || height <= 0 || !Number.isFinite(weight) || weight <= 0) return null;
    return bmiFromKgAndCm(weight, height);
  }, [meQuery.data?.height_cm, latestWeight]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Tracking</h1>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
          <p className="text-sm text-zinc-300">Latest weight</p>
          <p className="mt-2 text-3xl font-semibold">
            {latestWeight ? `${latestWeight.weight} kg` : "—"}
          </p>
          <p className="mt-1 text-sm text-zinc-400">{latestWeight ? latestWeight.date : ""}</p>
        </div>
        <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
          <p className="text-sm text-zinc-300">Height</p>
          <p className="mt-2 text-3xl font-semibold">
            {meQuery.data?.height_cm != null ? `${meQuery.data.height_cm} cm` : "—"}
          </p>
          <p className="mt-1 text-sm text-zinc-400">
            <Link href="/settings" className="text-zinc-200 underline hover:text-white">
              Settings
            </Link>
          </p>
        </div>
        <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
          <p className="text-sm text-zinc-300">Age</p>
          <p className="mt-2 text-3xl font-semibold">
            {meQuery.data?.age != null ? meQuery.data.age : "—"}
          </p>
          <p className="mt-1 text-sm text-zinc-400">years</p>
        </div>
        <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
          <p className="text-sm text-zinc-300">BMI</p>
          <p className="mt-2 text-3xl font-semibold">
            {bmi != null && Number.isFinite(bmi) ? bmi.toFixed(1) : "—"}
          </p>
          <p className="mt-1 text-sm text-zinc-400">{bmi == null ? "Needs weight + height" : "kg / m²"}</p>
        </div>
      </div>
      <WeightSection title="Weight" />
      <MeasurementsSection title="Circumference" />
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import ProtectedRoute from "../../components/ProtectedRoute";
import { api } from "../../lib/api";
import { ageFromBirthday } from "../../lib/today";
import BirthdayField from "../../components/Forms/BirthdayField";
import NumberField from "../../components/Forms/NumberField";
import FormButton from "../../components/Forms/FormButton";
import Link from "next/link";

type UserMe = {
  id: number;
  email: string;
  height_cm: number | null;
  birthday: string | null;
  age: number | null;
  trainer_username?: string | null;
};

export default function SettingsPage() {
  return (
    <ProtectedRoute>
      <SettingsContent />
    </ProtectedRoute>
  );
}

function SettingsContent() {
  const queryClient = useQueryClient();
  const [heightCm, setHeightCm] = useState<number | "">("");
  const [birthday, setBirthday] = useState("");

  const meQuery = useQuery({
    queryKey: ["users", "me"],
    queryFn: async () => (await api.get("/users/me")).data as UserMe,
  });

  useEffect(() => {
    if (!meQuery.data) return;
    setHeightCm(meQuery.data.height_cm ?? "");
    setBirthday(meQuery.data.birthday ?? "");
  }, [meQuery.data]);

  const age = birthday ? ageFromBirthday(birthday) : null;

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: { height_cm: number | null; birthday?: string | null } = {
        height_cm: heightCm === "" ? null : heightCm,
      };
      if (birthday) payload.birthday = birthday;
      else if (meQuery.data?.birthday) payload.birthday = null;
      const res = await api.patch("/users/me", payload);
      return res.data as UserMe;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users", "me"] });
    },
  });

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Settings</h1>
        {meQuery.data?.trainer_username ? (
          <Link href="/settings/trainer" className="text-sm text-zinc-300 hover:text-white">
            Trainer settings
          </Link>
        ) : null}
      </div>

      {meQuery.isLoading ? (
        <p className="text-sm text-zinc-300">Loading...</p>
      ) : meQuery.error ? (
        <p className="text-sm text-red-300">
          {String((meQuery.error as any)?.response?.data?.detail ?? "Failed to load profile")}
        </p>
      ) : (
        <div className="max-w-md rounded border border-zinc-800 bg-zinc-900 p-4">
          <p className="mb-4 text-sm text-zinc-400">
            Height is used for BMI with your latest weight. Age is calculated from your birthday.
          </p>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
          >
            <NumberField
              label="Height (cm)"
              step={0.1}
              value={heightCm}
              onChange={(e) =>
                setHeightCm(e.target.value === "" ? "" : Number(e.target.value))
              }
            />
            <BirthdayField value={birthday} onChange={setBirthday} />
            <p className="text-sm text-zinc-400">
              {age != null ? `Age: ${age}` : "Age appears once a birthday is set."}
            </p>
            <FormButton type="submit" loading={saveMutation.isPending}>
              Save
            </FormButton>
          </form>

          {saveMutation.isError ? (
            <p className="mt-3 text-sm text-red-300">
              {String(
                (saveMutation.error as any)?.response?.data?.detail ?? "Failed to save settings"
              )}
            </p>
          ) : null}
          {saveMutation.isSuccess ? (
            <p className="mt-3 text-sm text-zinc-300">Saved.</p>
          ) : null}
        </div>
      )}
    </div>
  );
}

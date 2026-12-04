"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import ProtectedRoute from "../../../components/ProtectedRoute";
import { api } from "../../../lib/api";
import { useMe } from "../../../lib/useMe";
import TextField from "../../../components/Forms/TextField";
import FormButton from "../../../components/Forms/FormButton";

type TrainerProfileOut = { trainer_username: string; display_name: string | null };

export default function TrainerSettingsPage() {
  return (
    <ProtectedRoute>
      <TrainerSettingsContent />
    </ProtectedRoute>
  );
}

function TrainerSettingsContent() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const meQuery = useMe();
  const [displayName, setDisplayName] = useState("");

  const profileQuery = useQuery({
    queryKey: ["trainer", "profile"],
    queryFn: async () => (await api.get("/trainer/profile")).data as TrainerProfileOut,
    enabled: Boolean(meQuery.data?.trainer_username),
    retry: false,
  });

  useEffect(() => {
    if (meQuery.isLoading) return;
    if (!meQuery.data?.trainer_username) {
      router.replace("/settings");
    }
  }, [meQuery.isLoading, meQuery.data?.trainer_username, router]);

  useEffect(() => {
    if (!profileQuery.data) return;
    setDisplayName(profileQuery.data.display_name ?? "");
  }, [profileQuery.data]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      const res = await api.patch("/trainer/profile", {
        display_name: displayName || null,
      });
      return res.data as TrainerProfileOut;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["users", "me"] });
      await queryClient.invalidateQueries({ queryKey: ["trainer", "profile"] });
    },
  });

  if (meQuery.isLoading || !meQuery.data?.trainer_username) {
    return <p className="text-sm text-zinc-300">Loading...</p>;
  }

  const trainerUsername = meQuery.data.trainer_username;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Trainer settings</h1>
        <Link href="/settings" className="text-sm text-zinc-300 hover:text-white">
          Back to settings
        </Link>
      </div>

      <div className="max-w-lg rounded border border-zinc-800 bg-zinc-900 p-4">
        <p className="mb-4 text-sm text-zinc-400">
          Your trainer username was set when you registered. Share it so clients can find you.
        </p>

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            updateMutation.mutate();
          }}
        >
          <TextField
            label="Trainer username"
            value={trainerUsername}
            disabled
          />
          <TextField
            label="Display name (optional)"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. Coach Maria"
          />

          <FormButton type="submit" loading={updateMutation.isPending}>
            Save
          </FormButton>
        </form>

        <div className="mt-4 rounded border border-zinc-800 bg-zinc-950 p-3">
          <p className="text-sm text-zinc-300">
            Share this with your clients:
            <span className="ml-2 font-mono text-zinc-100">{trainerUsername}</span>
          </p>
        </div>

        {updateMutation.isError ? (
          <p className="mt-3 text-sm text-red-300">
            {String((updateMutation.error as any)?.response?.data?.detail ?? "Failed")}
          </p>
        ) : null}
        {updateMutation.isSuccess ? (
          <p className="mt-3 text-sm text-zinc-300">Saved.</p>
        ) : null}
      </div>
    </div>
  );
}

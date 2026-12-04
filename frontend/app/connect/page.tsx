"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import ProtectedRoute from "../../components/ProtectedRoute";
import { api } from "../../lib/api";
import { useMe } from "../../lib/useMe";
import TextField from "../../components/Forms/TextField";
import FormButton from "../../components/Forms/FormButton";

type TrainerLookupOut = { trainer_username: string; display_name: string | null };
type ConnectionOut = {
  id: number;
  status: string;
  requested_at: string;
  responded_at: string | null;
  trainer_username: string | null;
  trainer_display_name: string | null;
};

export default function ConnectPage() {
  return (
    <ProtectedRoute>
      <ConnectContent />
    </ProtectedRoute>
  );
}

function ConnectContent() {
  const router = useRouter();
  const meQuery = useMe();
  const queryClient = useQueryClient();
  const [username, setUsername] = useState("");
  const normalized = useMemo(() => username.trim().toLowerCase(), [username]);

  useEffect(() => {
    if (meQuery.data?.trainer_username) {
      router.replace("/trainer");
    }
  }, [meQuery.data?.trainer_username, router]);

  const outgoingQuery = useQuery({
    queryKey: ["trainer", "connections", "outgoing"],
    queryFn: async () => (await api.get("/trainer/connections/outgoing")).data as ConnectionOut[],
    enabled: !meQuery.data?.trainer_username,
  });

  const lookupQuery = useQuery({
    queryKey: ["trainer", "lookup", normalized],
    queryFn: async () => (await api.get(`/trainer/lookup/${normalized}`)).data as TrainerLookupOut,
    enabled: false,
    retry: false,
  });

  const requestMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post("/trainer/connections", { trainer_username: normalized });
      return res.data as ConnectionOut;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["trainer", "connections", "outgoing"] });
    },
  });

  if (meQuery.isLoading || meQuery.data?.trainer_username) {
    return <p className="text-sm text-zinc-300">Loading...</p>;
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Connect to a trainer</h1>
        <Link href="/settings" className="text-sm text-zinc-300 hover:text-white">
          Settings
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
          <h2 className="mb-4 text-lg font-medium">Send request</h2>

          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              lookupQuery.refetch();
            }}
          >
            <TextField
              label="Trainer username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. coach_maria"
              required
            />
            <FormButton type="submit" loading={lookupQuery.isFetching} disabled={!normalized}>
              Preview trainer
            </FormButton>
          </form>

          {lookupQuery.data ? (
            <div className="mt-4 rounded border border-zinc-800 bg-zinc-950 p-3">
              <p className="text-sm text-zinc-200">
                Sending request to{" "}
                <span className="font-medium">
                  {lookupQuery.data.display_name ?? lookupQuery.data.trainer_username}
                </span>{" "}
                <span className="font-mono text-zinc-400">({lookupQuery.data.trainer_username})</span>
              </p>
              <div className="mt-3">
                <FormButton
                  type="button"
                  loading={requestMutation.isPending}
                  onClick={() => requestMutation.mutate()}
                >
                  Send request
                </FormButton>
              </div>
            </div>
          ) : null}

          {lookupQuery.isError ? (
            <p className="mt-3 text-sm text-red-300">
              {String((lookupQuery.error as any)?.response?.data?.detail ?? "Trainer not found")}
            </p>
          ) : null}
          {requestMutation.isError ? (
            <p className="mt-3 text-sm text-red-300">
              {String((requestMutation.error as any)?.response?.data?.detail ?? "Failed to send")}
            </p>
          ) : null}
          {requestMutation.isSuccess ? (
            <p className="mt-3 text-sm text-zinc-300">Request sent.</p>
          ) : null}
        </div>

        <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
          <h2 className="mb-4 text-lg font-medium">Your connections</h2>
          {outgoingQuery.isLoading ? (
            <p className="text-sm text-zinc-300">Loading...</p>
          ) : outgoingQuery.error ? (
            <p className="text-sm text-red-300">
              {String((outgoingQuery.error as any)?.response?.data?.detail ?? "Failed to load")}
            </p>
          ) : outgoingQuery.data?.length ? (
            <div className="space-y-2">
              {outgoingQuery.data.map((c) => (
                <div
                  key={c.id}
                  className="rounded border border-zinc-800 bg-zinc-950 px-3 py-2"
                >
                  <p className="text-sm text-zinc-200">
                    {c.trainer_display_name ?? c.trainer_username ?? "Trainer"}{" "}
                    {c.trainer_username ? (
                      <span className="font-mono text-zinc-400">({c.trainer_username})</span>
                    ) : null}
                  </p>
                  <p className="text-xs text-zinc-400">Status: {c.status}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-zinc-300">No requests yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}


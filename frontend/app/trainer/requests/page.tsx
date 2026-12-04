"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import TrainerRoute from "../../../components/TrainerRoute";
import { api } from "../../../lib/api";
import FormButton from "../../../components/Forms/FormButton";

type ConnectionOut = {
  id: number;
  status: string;
  requested_at: string;
  responded_at: string | null;
  client_email: string | null;
  client_display_name: string | null;
};

export default function TrainerRequestsPage() {
  return (
    <TrainerRoute>
      <TrainerRequestsContent />
    </TrainerRoute>
  );
}

function TrainerRequestsContent() {
  const queryClient = useQueryClient();
  const incomingQuery = useQuery({
    queryKey: ["trainer", "connections", "incoming"],
    queryFn: async () =>
      (await api.get("/trainer/connections/incoming")).data as ConnectionOut[],
  });

  const respondMutation = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: "accept" | "reject" }) => {
      const res = await api.patch(`/trainer/connections/${id}`, { action });
      return res.data as ConnectionOut;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["trainer", "connections", "incoming"] });
      await queryClient.invalidateQueries({ queryKey: ["trainer", "clients"] });
    },
  });

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Connection requests</h1>
        <Link href="/trainer" className="text-sm text-zinc-300 hover:text-white">
          Back to trainer
        </Link>
      </div>

      <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
        {incomingQuery.isLoading ? (
          <p className="text-sm text-zinc-300">Loading...</p>
        ) : incomingQuery.error ? (
          <p className="text-sm text-red-300">
            {String((incomingQuery.error as any)?.response?.data?.detail ?? "Failed to load")}
          </p>
        ) : incomingQuery.data?.length ? (
          <div className="space-y-3">
            {incomingQuery.data.map((r) => (
              <div
                key={r.id}
                className="rounded border border-zinc-800 bg-zinc-950 px-3 py-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm text-zinc-200">
                      {r.client_display_name ?? r.client_email ?? "Client"}
                    </p>
                    <p className="text-xs text-zinc-400">Requested at: {r.requested_at}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <FormButton
                      type="button"
                      loading={respondMutation.isPending}
                      onClick={() => respondMutation.mutate({ id: r.id, action: "reject" })}
                      className="bg-zinc-800 hover:bg-zinc-700"
                    >
                      Reject
                    </FormButton>
                    <FormButton
                      type="button"
                      loading={respondMutation.isPending}
                      onClick={() => respondMutation.mutate({ id: r.id, action: "accept" })}
                    >
                      Accept
                    </FormButton>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-zinc-300">No pending requests.</p>
        )}

        {respondMutation.isError ? (
          <p className="mt-3 text-sm text-red-300">
            {String((respondMutation.error as any)?.response?.data?.detail ?? "Failed to respond")}
          </p>
        ) : null}
      </div>
    </div>
  );
}


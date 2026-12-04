"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";

import TrainerRoute from "../../components/TrainerRoute";
import { api } from "../../lib/api";

type ClientSummaryOut = {
  client_id: number;
  email: string;
  display_name: string | null;
  latest_weight: number | null;
  latest_weight_date: string | null;
  recent_session_count: number;
};

type ConnectionOut = {
  id: number;
  requested_at: string;
  client_email: string | null;
  client_display_name: string | null;
};

export default function TrainerHomePage() {
  return (
    <TrainerRoute>
      <TrainerHomeContent />
    </TrainerRoute>
  );
}

function TrainerHomeContent() {
  const clientsQuery = useQuery({
    queryKey: ["trainer", "clients"],
    queryFn: async () => (await api.get("/trainer/clients")).data as ClientSummaryOut[],
  });

  const incomingQuery = useQuery({
    queryKey: ["trainer", "connections", "incoming"],
    queryFn: async () =>
      (await api.get("/trainer/connections/incoming")).data as ConnectionOut[],
  });

  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold">Clients</h1>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
          <h2 className="mb-4 text-lg font-medium">Clients</h2>
          {clientsQuery.isLoading ? (
            <p className="text-sm text-zinc-300">Loading...</p>
          ) : clientsQuery.error ? (
            <p className="text-sm text-red-300">
              {String((clientsQuery.error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail ?? "Failed to load")}
            </p>
          ) : clientsQuery.data?.length ? (
            <div className="space-y-2">
              {clientsQuery.data.map((client) => (
                <Link
                  key={client.client_id}
                  href={`/trainer/clients/${client.client_id}`}
                  className="block rounded border border-zinc-800 bg-zinc-950 px-3 py-2 hover:bg-zinc-900"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm text-zinc-200">{client.display_name ?? client.email}</p>
                    {client.latest_weight != null ? (
                      <p className="text-sm text-zinc-300">{client.latest_weight} kg</p>
                    ) : (
                      <p className="text-sm text-zinc-500">No weight</p>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400">
                    Sessions: {client.recent_session_count}
                    {client.latest_weight_date ? ` · Latest weight: ${client.latest_weight_date}` : ""}
                  </p>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-sm text-zinc-300">No active clients yet.</p>
          )}
        </div>

        <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
          <h2 className="mb-4 text-lg font-medium">Pending requests</h2>
          {incomingQuery.isLoading ? (
            <p className="text-sm text-zinc-300">Loading...</p>
          ) : incomingQuery.error ? (
            <p className="text-sm text-red-300">
              {String((incomingQuery.error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail ?? "Failed to load")}
            </p>
          ) : incomingQuery.data?.length ? (
            <div className="space-y-2">
              {incomingQuery.data.map((request) => (
                <div key={request.id} className="rounded border border-zinc-800 bg-zinc-950 px-3 py-2">
                  <p className="text-sm text-zinc-200">
                    {request.client_display_name ?? request.client_email ?? "Client"}
                  </p>
                  <p className="text-xs text-zinc-400">Requested at: {request.requested_at}</p>
                </div>
              ))}
              <Link href="/trainer/requests" className="text-sm text-zinc-300 hover:text-white">
                Review and respond
              </Link>
            </div>
          ) : (
            <p className="text-sm text-zinc-300">No pending requests.</p>
          )}
        </div>
      </div>
    </div>
  );
}

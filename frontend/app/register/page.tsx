"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";

import { api } from "../../lib/api";
import { getApiErrorMessage } from "../../lib/api-error";
import { getToken } from "../../lib/auth";
import TextField from "../../components/Forms/TextField";
import FormButton from "../../components/Forms/FormButton";

type RegisterPayload = {
  email: string;
  password: string;
  trainer_username?: string;
  display_name?: string | null;
};

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"client" | "trainer">("client");
  const [trainerUsername, setTrainerUsername] = useState("");

  useEffect(() => {
    const token = getToken();
    if (token) router.replace("/tracking");
  }, [router]);

  const mutation = useMutation({
    mutationFn: async (payload: RegisterPayload) => {
      const res = await api.post("/auth/register", payload);
      return res.data as { id: number; email: string };
    },
    onSuccess: () => {
      router.replace("/login");
    },
  });

  return (
    <div className="mx-auto w-full max-w-md">
      <h1 className="mb-6 text-2xl font-semibold">Register</h1>

      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const payload: RegisterPayload = { email: email.trim(), password };
          if (role === "trainer") {
            payload.trainer_username = trainerUsername.trim().toLowerCase();
            payload.display_name = null;
          }
          mutation.mutate(payload);
        }}
      >
        <div className="rounded border border-zinc-800 bg-zinc-900 p-1">
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => setRole("client")}
              className={
                role === "client"
                  ? "rounded bg-zinc-800 px-3 py-2 text-sm font-medium text-zinc-100"
                  : "rounded px-3 py-2 text-sm text-zinc-300 hover:text-white"
              }
            >
              Client
            </button>
            <button
              type="button"
              onClick={() => setRole("trainer")}
              className={
                role === "trainer"
                  ? "rounded bg-zinc-800 px-3 py-2 text-sm font-medium text-zinc-100"
                  : "rounded px-3 py-2 text-sm text-zinc-300 hover:text-white"
              }
            >
              Trainer
            </button>
          </div>
        </div>

        <TextField
          label="Email"
          value={email}
          placeholder="you@example.com"
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />
        <TextField
          label="Password"
          type="password"
          value={password}
          placeholder="123456"
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          required
        />

        {role === "trainer" ? (
          <div>
            <TextField
              label="Trainer username"
              value={trainerUsername}
              placeholder="e.g. coach_maria"
              onChange={(e) => setTrainerUsername(e.target.value)}
              required
            />
            <p className="mt-2 text-xs text-zinc-400">
              Allowed: lowercase letters, numbers, underscores (3–30 chars).
            </p>
          </div>
        ) : null}

        {mutation.isError ? (
          <p className="text-sm text-red-300">{getApiErrorMessage(mutation.error)}</p>
        ) : null}

        <FormButton
          type="submit"
          loading={mutation.isPending}
          disabled={!email || !password || (role === "trainer" && !trainerUsername.trim())}
        >
          Create account
        </FormButton>

        {mutation.isSuccess ? (
          <p className="pt-2 text-sm text-zinc-300">Redirecting to login...</p>
        ) : null}

        <p className="text-center text-sm text-zinc-400">
          Already have an account?{" "}
          <Link href="/login" className="text-zinc-100 underline">
            Login
          </Link>
        </p>
      </form>
    </div>
  );
}


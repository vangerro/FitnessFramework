"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { getToken } from "../lib/auth";
import { useMe } from "../lib/useMe";

export default function TrainerRoute({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const meQuery = useMe();

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }
  }, [router]);

  if (meQuery.isLoading) {
    return (
      <div className="text-sm text-zinc-300" aria-busy="true">
        Loading...
      </div>
    );
  }

  if (meQuery.error) {
    return (
      <div className="text-sm text-red-300">
        {String((meQuery.error as any)?.response?.data?.detail ?? "Failed to load profile")}
      </div>
    );
  }

  if (!meQuery.data?.trainer_username) {
    router.replace("/tracking");
    return null;
  }

  return <>{children}</>;
}


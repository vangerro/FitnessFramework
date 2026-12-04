"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { usePathname } from "next/navigation";

import { api } from "../lib/api";
import { isTabActive, primaryTabs } from "../lib/nav";

const HIDDEN_PATHS = new Set(["/", "/login", "/register"]);

export default function MobileTabBar() {
  const pathname = usePathname();
  const hidden = HIDDEN_PATHS.has(pathname);
  const meQuery = useQuery({
    queryKey: ["users", "me"],
    queryFn: async () => (await api.get("/users/me")).data as { trainer_username: string | null },
    enabled: !hidden,
    retry: false,
  });
  if (hidden) return null;

  const tabs = primaryTabs(Boolean(meQuery.data?.trainer_username));

  return (
    <nav
      aria-label="Tracking"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-white/25 bg-brand pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div
        className="mx-auto grid max-w-5xl"
        style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
      >
        {tabs.map((tab) => {
          const active = isTabActive(pathname, tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={[
                "flex min-h-12 items-center justify-center border-b-2 px-1 text-center text-sm font-medium",
                active ? "border-white font-semibold text-white" : "border-transparent text-white/70",
              ].join(" ")}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

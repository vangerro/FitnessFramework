"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";

import { clearToken } from "../lib/auth";
import { api } from "../lib/api";
import { isTabActive, primaryTabs, TRACKING_HREF } from "../lib/nav";

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const isAuthPage = pathname === "/login" || pathname === "/register";

  const meQuery = useQuery({
    queryKey: ["users", "me"],
    queryFn: async () => (await api.get("/users/me")).data as { trainer_username: string | null },
    enabled: !isAuthPage,
    retry: false,
  });
  const isTrainer = Boolean(meQuery.data?.trainer_username);
  const tabs = primaryTabs(isTrainer);

  const onLogout = () => {
    clearToken();
    router.replace("/login");
  };

  return (
    <header className="border-b border-white/25 bg-brand pt-[env(safe-area-inset-top)]">
      <nav className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2">
        <div className="flex items-center gap-4">
          <Link href={isAuthPage ? "/" : TRACKING_HREF} className="flex items-center gap-2">
            <img
              src="/brand/fitnessframework-logo.jpg"
              alt=""
              className="h-10 w-10 rounded-md"
            />
            <span className="sr-only text-base font-semibold tracking-tight text-white sm:not-sr-only sm:inline">
              FitnessFramework
            </span>
          </Link>
          {isAuthPage ? (
            <div className="flex items-center gap-3">
              <Link href="/login" className="text-sm text-white/80 hover:text-white">
                Login
              </Link>
              <Link href="/register" className="text-sm text-white/80 hover:text-white">
                Register
              </Link>
            </div>
          ) : (
            <div className="hidden items-center gap-3 md:flex">
              {tabs.map((tab) => (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={isTabActive(pathname, tab.href) ? "page" : undefined}
                  className={
                    isTabActive(pathname, tab.href)
                      ? "text-sm font-semibold text-white underline decoration-2 underline-offset-8"
                      : "text-sm text-white/75 hover:text-white"
                  }
                >
                  {tab.label}
                </Link>
              ))}
            </div>
          )}
        </div>
        {!isAuthPage ? (
          <div className="flex items-center gap-3">
            {isTrainer ? null : (
              <Link href="/connect" className="text-sm text-white/80 hover:text-white">
                Connect
              </Link>
            )}
            <Link href="/settings" className="text-sm text-white/80 hover:text-white">
              Settings
            </Link>
            <button
              type="button"
              onClick={onLogout}
              className="rounded bg-white/15 px-3 py-1 text-sm text-white hover:bg-white/25"
            >
              Logout
            </button>
          </div>
        ) : null}
      </nav>
    </header>
  );
}

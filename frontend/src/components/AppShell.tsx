import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { NavLink, Outlet, Link } from "react-router-dom";
import { request } from "../lib/api";
import { useMe } from "../lib/auth";
import { BookIcon, CalendarIcon, ChartIcon, HomeIcon, UserIcon } from "./Icons";

const NAV: { to: string; label: string; icon: (props: { className?: string }) => ReactNode }[] = [
  { to: "/today", label: "Today", icon: HomeIcon },
  { to: "/learn", label: "Learn", icon: BookIcon },
  { to: "/plan", label: "Plan", icon: CalendarIcon },
  { to: "/progress", label: "Progress", icon: ChartIcon },
  { to: "/me", label: "Me", icon: UserIcon },
];

function useUnread() {
  return useQuery({
    queryKey: ["notifications", "count"],
    queryFn: () => request<{ count: number }>("/notifications/unread-count"),
    refetchInterval: 60_000,
    select: (data) => data.count,
  });
}

const topLink = (isActive: boolean) =>
  `flex h-14 items-center border-b-2 px-3 text-sm ${isActive ? "border-accent font-medium text-ink" : "border-transparent text-ink-soft hover:text-ink"}`;

export function AppShell() {
  const me = useMe();
  const unread = useUnread();
  const count = unread.data ?? 0;
  const alerts = count > 0 ? `Alerts (${count})` : "Alerts";
  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-accent focus:p-3 focus:text-white">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-line bg-surface">
        <div className="flex h-14 w-full items-center gap-6 px-4 lg:px-12">
          <Link to="/today" className="font-semibold">
            Thesis
          </Link>
          <nav aria-label="Main" className="hidden h-full items-center lg:flex">
            {NAV.filter((item) => item.to !== "/me").map(({ to, label }) => (
              <NavLink key={to} to={to} className={({ isActive }) => topLink(isActive)}>
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex h-full items-center">
            <NavLink to="/notifications" className={({ isActive }) => topLink(isActive)}>
              {alerts}
            </NavLink>
            <NavLink to="/me" className={({ isActive }) => `${topLink(isActive)} hidden lg:flex`}>
              {me.data?.name ?? "Me"}
            </NavLink>
          </div>
        </div>
      </header>

      <main id="main" className="w-full flex-1 px-4 pb-28 pt-6 lg:px-12 lg:pb-16 lg:pt-8">
        <Outlet />
      </main>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {NAV.map(({ to, label, icon: ItemIcon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs ${isActive ? "font-medium text-accent" : "text-ink-soft"}`
            }
          >
            <ItemIcon className="h-5 w-5" />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

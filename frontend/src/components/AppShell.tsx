import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { NavLink, Outlet, Link, useLocation, useNavigationType } from "react-router-dom";
import { request } from "../lib/api";
import { useMe } from "../lib/auth";
import { BellIcon } from "./Icons";
import { navFor } from "./navigation";

function useUnread() {
  return useQuery({
    queryKey: ["notifications", "count"],
    queryFn: () => request<{ count: number }>("/notifications/unread-count"),
    refetchInterval: 60_000,
    select: (data) => data.count,
  });
}

const topLink = (isActive: boolean) =>
  `flex h-14 items-center whitespace-nowrap border-b-2 px-1.5 text-sm min-[400px]:px-2 lg:px-3 ${isActive ? "border-accent font-medium text-ink" : "border-transparent text-ink/75 hover:text-ink"}`;

/** Phones: the pages without a bottom tab are icon buttons in the top bar (feature 15). */
const iconLink = (isActive: boolean) =>
  `relative flex h-11 w-11 items-center justify-center rounded-full ${isActive ? "bg-muted text-accent" : "text-ink/75 hover:text-ink"}`;

const initials = (name: string | undefined) =>
  (name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "Me";

export function AppShell() {
  const me = useMe();
  const nav = navFor(me.data?.is_team ?? false);
  const unread = useUnread();
  const count = unread.data ?? 0;
  const alerts = count > 0 ? `Alerts (${count})` : "Alerts";
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  // Start new pages at the top; the footer links would otherwise open them scrolled down. Back keeps its place.
  useEffect(() => {
    if (navigationType !== "POP") window.scrollTo(0, 0);
  }, [pathname, navigationType]);
  return (
    <div className="flex min-h-dvh flex-col bg-page">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-accent-fill focus:p-3 focus:text-on-accent">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-line bg-surface">
        <div className="flex h-14 w-full items-center gap-2 px-4 lg:gap-6 lg:px-12">
          <Link to="/today" className="font-display text-lg">
            Thesis
          </Link>
          <nav aria-label="Main" className="hidden h-full flex-1 items-center lg:flex">
            {nav.map(({ to, label }) => (
              <NavLink key={to} to={to} className={({ isActive }) => topLink(isActive)}>
                {label}
              </NavLink>
            ))}
            <NavLink to="/notifications" className={({ isActive }) => `${topLink(isActive)} ml-auto`}>
              {alerts}
            </NavLink>
            <NavLink to="/me" aria-label={`Me: ${me.data?.name ?? ""}`} className={({ isActive }) => topLink(isActive)}>
              {me.data?.name ?? "Me"}
            </NavLink>
          </nav>
          <nav aria-label="More" className="ml-auto flex h-full items-center gap-0.5 lg:hidden">
            {nav.filter((item) => !item.tab).map(({ to, label, icon: ItemIcon }) => (
              <NavLink key={to} to={to} aria-label={label} title={label} className={({ isActive }) => iconLink(isActive)}>
                {({ isActive }) => <ItemIcon className="h-6 w-6" weight={isActive ? "fill" : "regular"} />}
              </NavLink>
            ))}
            <NavLink to="/notifications" aria-label={alerts} title="Alerts" className={({ isActive }) => iconLink(isActive)}>
              {({ isActive }) => (
                <>
                  <BellIcon className="h-6 w-6" weight={isActive ? "fill" : "regular"} />
                  {count > 0 && (
                    <span
                      aria-hidden
                      className="num absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-fill px-1 text-xs font-bold text-on-accent"
                    >
                      {count > 9 ? "9+" : count}
                    </span>
                  )}
                </>
              )}
            </NavLink>
            <NavLink to="/me" aria-label="Me" title="Me" className={({ isActive }) => iconLink(isActive)}>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-xs font-bold text-ink">{initials(me.data?.name)}</span>
            </NavLink>
          </nav>
        </div>
      </header>

      <main id="main" className="w-full flex-1 px-4 pb-40 pt-6 lg:px-12 lg:pb-16 lg:pt-8">
        <Outlet />
      </main>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 grid auto-cols-fr grid-flow-col border-t border-line bg-page pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {nav.filter((item) => item.tab).map(({ to, label, icon: ItemIcon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs ${
                isActive ? "font-semibold text-accent" : "text-ink-soft"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <ItemIcon className="h-6 w-6" weight={isActive ? "fill" : "regular"} />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

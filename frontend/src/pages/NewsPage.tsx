import { useQuery } from "@tanstack/react-query";
import { AnnouncementBody, external } from "../components/AnnouncementBody";
import { ExternalIcon } from "../components/Icons";
import { EmptyState, PageHeader, Pill, QueryBoundary } from "../components/ui";
import type { Announcement } from "../lib/announcements";
import { request } from "../lib/api";
import { ARELLANO_LINKS } from "../lib/arellano";
import { formatDay } from "../lib/time";

function Announcements() {
  const list = useQuery({ queryKey: ["announcements"], queryFn: () => request<Announcement[]>("/announcements") });
  return (
    <section aria-labelledby="announcements-heading">
      <h2 id="announcements-heading" className="mb-3 text-2xl font-extrabold [font-stretch:100%]">
        Announcements
      </h2>
      <QueryBoundary query={list}>
        {(items) =>
          items.length === 0 ? (
            <EmptyState title="No announcements yet">Notices from the app team, like pilot dates and survey reminders, show up here.</EmptyState>
          ) : (
            <ul className="divide-y divide-line rounded-xl bg-surface px-4 md:px-5">
              {items.map((item) => (
                <li key={item.id} className="py-4">
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                    <h3 className="min-w-0 break-words text-lg font-bold">{item.title}</h3>
                    <Pill soft>{formatDay(item.created_at, "short")}</Pill>
                  </div>
                  <AnnouncementBody item={item} />
                </li>
              ))}
            </ul>
          )
        }
      </QueryBoundary>
    </section>
  );
}

function ArellanoLinks() {
  return (
    <section aria-labelledby="links-heading">
      <h2 id="links-heading" className="mb-1 text-2xl font-extrabold [font-stretch:100%]">
        Arellano links
      </h2>
      <p className="mb-4 text-sm text-ink-soft">Official pages, taken from arellano.edu.ph. Each opens in a new tab.</p>
      <div className="grid gap-6 md:grid-cols-2">
        {ARELLANO_LINKS.map((group) => (
          <div key={group.title}>
            <h3 className="mb-2 text-lg font-bold">{group.title}</h3>
            <ul className="divide-y divide-line rounded-xl bg-surface px-4 md:px-5">
              {group.links.map((link) => (
                <li key={`${group.title}-${link.label}`}>
                  <a href={link.href} {...external} className="flex min-h-12 items-center justify-between gap-3 py-2 hover:text-accent">
                    <span className="min-w-0">
                      <span className="block truncate font-bold">{link.label}</span>
                      <span className="block text-sm text-ink-soft">{link.site}</span>
                    </span>
                    <ExternalIcon className="h-5 w-5 shrink-0 text-ink-soft" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

export function NewsPage() {
  return (
    <div className="space-y-10">
      <PageHeader title="News" />
      <Announcements />
      <ArellanoLinks />
    </div>
  );
}

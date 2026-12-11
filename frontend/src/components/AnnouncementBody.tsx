import type { Announcement } from "../lib/announcements";
import { ExternalIcon } from "./Icons";

export const external = { target: "_blank", rel: "noopener noreferrer" } as const;

export function AnnouncementBody({ item }: { item: Announcement }) {
  return (
    <>
      {item.body && <p className="mt-1 whitespace-pre-wrap break-words text-ink-soft">{item.body}</p>}
      {item.link && (
        <a href={item.link} {...external} className="mt-2 inline-flex min-h-11 items-center gap-1.5 font-medium text-accent hover:underline">
          Open link
          <ExternalIcon className="h-4 w-4" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      )}
    </>
  );
}

/** Feature 5: short notices the team posts. Plain text; `link` is always https. */
export interface Announcement {
  id: number;
  title: string;
  body: string;
  link: string | null;
  created_at: string;
  updated_at: string;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** The newest announcement if it was posted in the last 7 days (Today only shows fresh news). */
export function freshest(items: Announcement[], now: Date = new Date()): Announcement | undefined {
  const newest = items[0];
  if (!newest) return undefined;
  return now.getTime() - new Date(newest.created_at).getTime() <= WEEK_MS ? newest : undefined;
}

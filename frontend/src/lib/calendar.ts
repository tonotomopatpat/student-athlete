import { addDays, startOfDay } from "./time";

/** The week grid shows 6 AM to 11 PM. */
export const DAY_START = 6 * 60;
export const DAY_END = 23 * 60;
/** Free gaps shorter than this get no label. */
export const MIN_GAP = 30;

export interface Span {
  start: number;
  end: number;
}

export interface Placed<T> extends Span {
  item: T;
  column: number;
  columns: number;
  /** Blocks that overlap, directly or through others, share a cluster number. */
  cluster: number;
}

/** Weeks start on Sunday, as on the campus calendar. */
export function startOfWeek(date: Date): Date {
  const day = startOfDay(date);
  return addDays(day, -day.getDay());
}

/** Minutes after midnight of a naive time like "2026-12-07T09:30:00". */
export function minuteOfDay(value: string): number {
  return Number(value.slice(11, 13)) * 60 + Number(value.slice(14, 16));
}

/** Minutes of an item on its start day; an end on a later day runs to midnight. */
export function spanOf(start: string, end: string | null): Span {
  const from = minuteOfDay(start);
  if (!end) return { start: from, end: from };
  const to = end.slice(0, 10) > start.slice(0, 10) ? 24 * 60 : minuteOfDay(end);
  return { start: from, end: Math.max(to, from) };
}

/** Puts overlapping blocks side by side: each gets a column, and every block in a cluster shares its column count. */
export function placeBlocks<T>(blocks: (Span & { item: T })[]): Placed<T>[] {
  const sorted = [...blocks].sort((a, b) => a.start - b.start || b.end - a.end);
  const placed: Placed<T>[] = [];
  let cluster: Placed<T>[] = [];
  let clusterEnd = -1;
  let clusterId = 0;
  const close = () => {
    const columns = Math.max(...cluster.map((block) => block.column)) + 1;
    for (const block of cluster) block.columns = columns;
    cluster = [];
    clusterEnd = -1;
    clusterId += 1;
  };
  for (const block of sorted) {
    if (cluster.length > 0 && block.start >= clusterEnd) close();
    const taken = new Set(cluster.filter((other) => other.end > block.start).map((other) => other.column));
    let column = 0;
    while (taken.has(column)) column += 1;
    const next: Placed<T> = { ...block, column, columns: 1, cluster: clusterId };
    cluster.push(next);
    placed.push(next);
    clusterEnd = Math.max(clusterEnd, block.end);
  }
  if (cluster.length > 0) close();
  return placed;
}

/** Free stretches of at least `min` minutes between `from` and `to`, around the busy spans. */
export function freeGaps(busy: Span[], from: number, to: number, min = MIN_GAP): Span[] {
  const gaps: Span[] = [];
  let cursor = from;
  for (const span of [...busy].sort((a, b) => a.start - b.start)) {
    if (span.start > cursor) gaps.push({ start: cursor, end: Math.min(span.start, to) });
    cursor = Math.max(cursor, span.end);
    if (cursor >= to) break;
  }
  if (cursor < to) gaps.push({ start: cursor, end: to });
  return gaps.filter((gap) => gap.end - gap.start >= min);
}

/** "1 h 30 free", "2 h free", "45 min free". */
export function formatGap(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min free`;
  return rest === 0 ? `${hours} h free` : `${hours} h ${rest} free`;
}

/** First day shown and number of days for the month grid: whole weeks covering the month. */
export function monthRange(anchor: Date): { from: Date; days: number } {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
  const from = startOfWeek(first);
  const to = addDays(startOfWeek(last), 7);
  return { from, days: Math.round((to.getTime() - from.getTime()) / 86_400_000) };
}

/** "6 AM", "12 PM", "11 PM". */
export function hourLabel(minutes: number): string {
  const hour = Math.floor(minutes / 60) % 24;
  return `${hour % 12 === 0 ? 12 : hour % 12} ${hour < 12 ? "AM" : "PM"}`;
}

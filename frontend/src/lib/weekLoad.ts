import type { Occurrence } from "./api";
import { addDays, startOfDay } from "./time";

/** Week load chart (feature 14): hours per week, split by what they went to. */
export const LOAD_PARTS = ["study", "class", "training", "games", "other"] as const;
export type LoadPart = (typeof LOAD_PARTS)[number];

export const LOAD_LABEL: Record<LoadPart, string> = {
  study: "Study done",
  class: "Class",
  training: "Training",
  games: "Games",
  other: "Other",
};

export interface StudyDone {
  completed_at: string;
  minutes: number;
}

export interface WeekLoad {
  start: Date;
  hours: Record<LoadPart, number>;
}

function partOf(kind: Occurrence["kind"]): LoadPart {
  switch (kind) {
    case "class":
      return "class";
    case "training":
      return "training";
    case "competition":
      return "games";
    case "exam":
    case "travel":
    case "other":
      return "other";
    default: {
      const unknown: never = kind;
      return unknown;
    }
  }
}

/** Sunday at midnight of the week holding `date`, like the Plan calendar. */
export function weekStart(date: Date): Date {
  const day = startOfDay(date);
  return addDays(day, -day.getDay());
}

/** The last `count` weeks, oldest first, ending with this week. */
export function lastWeeks(now: Date, count: number): Date[] {
  const current = weekStart(now);
  return Array.from({ length: count }, (_, index) => addDays(current, (index - count + 1) * 7));
}

const empty = (): Record<LoadPart, number> => ({ study: 0, class: 0, training: 0, games: 0, other: 0 });
const HOUR_MS = 60 * 60 * 1000;

/** Each item counts in full to the week of the day it starts on. */
export function weekLoads(weeks: Date[], commitments: Occurrence[], studyDone: StudyDone[]): WeekLoad[] {
  const loads = weeks.map((start) => ({ start, hours: empty() }));
  const index = new Map(weeks.map((start, i) => [start.getTime(), i]));
  const add = (when: Date, part: LoadPart, hours: number) => {
    const slot = index.get(weekStart(when).getTime());
    if (slot !== undefined && hours > 0) loads[slot].hours[part] += hours;
  };
  for (const item of commitments) {
    const start = new Date(item.start_at);
    add(start, partOf(item.kind), (new Date(item.end_at).getTime() - start.getTime()) / HOUR_MS);
  }
  for (const done of studyDone) add(new Date(done.completed_at), "study", done.minutes / 60);
  return loads;
}

export const totalHours = (load: WeekLoad, parts: readonly LoadPart[] = LOAD_PARTS) =>
  parts.reduce((sum, part) => sum + load.hours[part], 0);

/** "9 h", "1.5 h", "0 h": one decimal only when it isn't a whole hour. */
export const formatHours = (hours: number) => `${Number.isInteger(Math.round(hours * 10) / 10) ? Math.round(hours) : (Math.round(hours * 10) / 10).toFixed(1)} h`;

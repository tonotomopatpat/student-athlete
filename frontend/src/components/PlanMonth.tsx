import type { ReactNode } from "react";
import type { AgendaDay, AgendaItem } from "../lib/agenda";
import type { CommitmentKind } from "../lib/api";
import { formatDay, formatTime, parseNaive, toDateInput } from "../lib/time";
import { ClassIcon, ExamIcon, FileIcon, GameIcon, OtherIcon, StopwatchIcon, StudyIcon, TrainingIcon, TravelIcon } from "./Icons";
import { kindLabel } from "./tones";
import { Pill, Row } from "./ui";

/* Plan trial (feature 12): the PySports-style month of icon tiles and the selected day's list. */

type IconComponent = (props: { className?: string }) => ReactNode;

export const KIND_ICON: Record<CommitmentKind, IconComponent> = {
  class: ClassIcon,
  training: TrainingIcon,
  competition: GameIcon,
  exam: ExamIcon,
  travel: TravelIcon,
  other: OtherIcon,
};

function itemIcon(item: AgendaItem): IconComponent {
  switch (item.kind) {
    case "commitment":
      return KIND_ICON[item.commitmentKind ?? "other"];
    case "session":
      return StudyIcon;
    case "due":
      return FileIcon;
    default: {
      const never: never = item.kind;
      return never;
    }
  }
}

function itemTag(item: AgendaItem): string {
  switch (item.kind) {
    case "commitment":
      return kindLabel(item.commitmentKind);
    case "session":
      return "Study";
    case "due":
      return "Deadline";
    default: {
      const never: never = item.kind;
      return never;
    }
  }
}

/** "0:45", "1:30". */
function duration(start: string, end: string): string {
  const minutes = Math.max(0, Math.round((parseNaive(end).getTime() - parseNaive(start).getTime()) / 60_000));
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

function summary(items: AgendaItem[]): string {
  const commitments = items.filter((item) => item.kind === "commitment").length;
  const sessions = items.filter((item) => item.kind === "session").length;
  const due = items.filter((item) => item.kind === "due").length;
  const parts = [
    commitments ? plural(commitments, "commitment") : "",
    sessions ? plural(sessions, "study block") : "",
    due ? plural(due, "deadline") : "",
  ].filter(Boolean);
  return parts.length ? parts.join(", ") : "nothing scheduled";
}

const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

export function TrialMonth({
  days,
  month,
  selected,
  compact,
  onSelect,
}: {
  days: AgendaDay[];
  month: number;
  selected: string;
  compact: boolean;
  onSelect: (date: Date) => void;
}) {
  const todayKey = toDateInput(new Date());
  const selectedDay = days.find((day) => day.key === selected);
  // Drop trailing weeks that hold no day of this month.
  const lastInMonth = days.reduce((last, day, index) => (day.date.getMonth() === month ? index : last), 0);
  const shown = days.slice(0, Math.ceil((lastInMonth + 1) / 7) * 7);
  const maxIcons = compact ? 2 : 4;
  return (
    <div>
      <div aria-hidden className="grid grid-cols-7 gap-1.5 md:gap-2">
        {WEEKDAYS.map((name, index) => (
          <span
            key={name}
            className={`rounded-full py-1 text-center text-[11px] tracking-wide md:py-1.5 md:text-sm ${
              selectedDay?.date.getDay() === index ? "bg-muted font-bold text-ink" : "bg-surface font-medium text-ink-soft"
            }`}
          >
            {name}
          </span>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-7 gap-1.5 md:mt-2 md:gap-2">
        {shown.map((day) => {
          if (day.date.getMonth() !== month) return <span key={day.key} aria-hidden />;
          const active = day.key === selected;
          const isToday = day.key === todayKey;
          const commitments = day.items.filter((item) => item.kind === "commitment");
          const games = commitments.filter((item) => item.commitmentKind === "competition");
          const others = games.length > 0 && !compact ? commitments.filter((item) => item.commitmentKind !== "competition") : commitments;
          const hasStudy = day.items.some((item) => item.kind === "session");
          const hasDue = day.items.some((item) => item.kind === "due");
          return (
            <button
              key={day.key}
              type="button"
              aria-pressed={active}
              aria-current={isToday ? "date" : undefined}
              aria-label={`${formatDay(day.date, "long")}: ${summary(day.items)}`}
              onClick={() => onSelect(day.date)}
              className={`relative flex min-h-16 min-w-0 flex-col items-center justify-between gap-1 rounded-lg px-1 pb-1 pt-3 transition-colors md:min-h-24 md:rounded-xl md:pb-1.5 ${
                active ? "bg-accent-soft outline-2 -outline-offset-2 outline-accent" : "bg-surface hover:bg-muted"
              }`}
            >
              {hasDue && (
                <span
                  aria-hidden
                  className="absolute left-0 top-0 h-3.5 w-3.5 rounded-tl-lg bg-mark-due [clip-path:polygon(0_0,100%_0,0_100%)] md:h-4 md:w-4 md:rounded-tl-xl"
                />
              )}
              {hasStudy && <span aria-hidden className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-mark-study md:right-2 md:top-2 md:h-2 md:w-2" />}
              <span aria-hidden className="flex min-w-0 max-w-full flex-1 flex-col items-center justify-center gap-0.5">
                {games.length > 0 && !compact && (
                  <span className="line-clamp-2 max-w-full break-words text-center text-xs font-bold uppercase leading-tight text-ink">
                    {games.map((item) => item.title).join(" · ")}
                  </span>
                )}
                {others.length > 0 && (
                  <span className="flex flex-wrap items-center justify-center gap-0.5 text-ink">
                    {others.slice(0, maxIcons).map((item) => {
                      const ItemIcon = itemIcon(item);
                      return <ItemIcon key={item.key} className="h-4 w-4 md:h-6 md:w-6" />;
                    })}
                    {others.length > maxIcons && <span className="num text-[10px] font-semibold md:text-xs">+{others.length - maxIcons}</span>}
                  </span>
                )}
              </span>
              <span
                className={`num text-xs md:text-sm ${active ? "font-bold text-ink" : isToday ? "font-bold text-accent" : "text-ink-soft"}`}
              >
                {day.date.getDate()}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const LEGEND_KINDS: CommitmentKind[] = ["class", "training", "competition", "exam", "travel"];

export function TrialLegend() {
  return (
    <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-ink-soft">
      {LEGEND_KINDS.map((kind) => {
        const KindIcon = KIND_ICON[kind];
        return (
          <li key={kind} className="flex items-center gap-1.5">
            <KindIcon className="h-4 w-4 text-ink" />
            {kindLabel(kind)}
          </li>
        );
      })}
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="h-2 w-2 rounded-full bg-mark-study" />
        Study block placed
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="h-3 w-3 bg-mark-due [clip-path:polygon(0_0,100%_0,0_100%)]" />
        Deadline
      </li>
    </ul>
  );
}

/** The list of one day's items, as rows with time, duration and tag pills. Without `onOpen`, commitments aren't buttons. */
export function DayList({
  title,
  items,
  onOpen,
  empty = "Nothing on this day.",
  headingId = "day-heading",
}: {
  title: string;
  items: AgendaItem[];
  onOpen?: (commitmentId: number) => void;
  empty?: string;
  headingId?: string;
}) {
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="text-2xl font-extrabold [font-stretch:100%] md:text-3xl">
        {title}
      </h2>
      {items.length === 0 ? (
        <p className="mt-3 rounded-xl bg-surface px-4 py-5 text-ink-soft">{empty}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {items.map((item) => {
            const ItemIcon = itemIcon(item);
            const { commitmentId, link } = item;
            return (
              <li key={item.key}>
                <Row
                  icon={<ItemIcon />}
                  title={item.title}
                  sub={item.kind === "session" ? item.detail : undefined}
                  pills={
                    <>
                      <Pill>{formatTime(item.start)}</Pill>
                      {item.end && (
                        <Pill>
                          <StopwatchIcon className="h-4 w-4" />
                          <span className="sr-only">Duration</span>
                          {duration(item.start, item.end)}
                        </Pill>
                      )}
                      <Pill soft>{itemTag(item)}</Pill>
                    </>
                  }
                  to={link}
                  onClick={commitmentId !== undefined && onOpen ? () => onOpen(commitmentId) : undefined}
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** "Friday 11". */
export const dayTitle = (date: Date) => `${date.toLocaleDateString("en-PH", { weekday: "long" })} ${date.getDate()}`;

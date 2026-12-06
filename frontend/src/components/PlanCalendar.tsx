import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import type { AgendaDay, AgendaItem } from "../lib/agenda";
import type { CommitmentKind } from "../lib/api";
import {
  DAY_END,
  DAY_START,
  formatGap,
  freeGaps,
  hourLabel,
  placeBlocks,
  spanOf,
  type Placed,
  type Span,
} from "../lib/calendar";
import { formatDay, formatTime, minutesToClock, toDateInput } from "../lib/time";
import { KIND_OPTIONS } from "./PlanDialogs";
import { Dialog } from "./ui";

/** Pixels per hour in the week grid; the hour slots below are h-12 to match. */
const HOUR = 48;
const px = (minutes: number) => (minutes / 60) * HOUR;
const HOURS = Array.from({ length: (DAY_END - DAY_START) / 60 }, (_, i) => DAY_START + i * 60);
/** Shortest block drawn, so a 10-minute item stays readable. */
const MIN_BLOCK = 25;
/** Overlapping blocks side by side, at most; the rest sit behind a "+N" button. */
const MAX_COLUMNS = 3;

interface Tone {
  block: string;
  label: string;
  dot: string;
}

const CLASS: Tone = { block: "border-k-class/40 bg-k-class-soft", label: "text-k-class", dot: "bg-k-class" };
const TRAINING: Tone = { block: "border-k-training/40 bg-k-training-soft", label: "text-k-training", dot: "bg-k-training" };
const GAME: Tone = { block: "border-k-game/40 bg-k-game-soft", label: "text-k-game", dot: "bg-k-game" };
const EXAM: Tone = { block: "border-k-exam/40 bg-k-exam-soft", label: "text-k-exam", dot: "bg-k-exam" };
const TRAVEL: Tone = { block: "border-k-travel/40 bg-k-travel-soft", label: "text-k-travel", dot: "bg-k-travel" };
const STUDY: Tone = { block: "border-dashed border-accent bg-accent-soft", label: "text-accent", dot: "bg-accent" };
const DUE: Tone = { block: "border-dashed border-deadline-ink bg-deadline", label: "text-deadline-ink", dot: "bg-deadline-ink" };

const KIND_TONE: Record<CommitmentKind, Tone> = {
  class: CLASS,
  training: TRAINING,
  competition: GAME,
  exam: EXAM,
  travel: TRAVEL,
  other: TRAVEL,
};

export const LEGEND: { label: string; tone: Tone }[] = [
  ...KIND_OPTIONS.filter((option) => option.value !== "other").map((option) => ({ label: option.label, tone: KIND_TONE[option.value] })),
  { label: "Study block (placed by the app)", tone: STUDY },
  { label: "Deadline", tone: DUE },
];

const kindLabel = (kind: CommitmentKind | undefined) => KIND_OPTIONS.find((option) => option.value === kind)?.label ?? "Busy";

function toneOf(item: AgendaItem): Tone {
  switch (item.kind) {
    case "session":
      return STUDY;
    case "due":
      return DUE;
    case "commitment":
      return KIND_TONE[item.commitmentKind ?? "other"];
    default: {
      const unknown: never = item.kind;
      throw new Error(`Unknown agenda kind ${String(unknown)}`);
    }
  }
}

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", notify);
      return () => list.removeEventListener("change", notify);
    },
    () => window.matchMedia(query).matches,
  );
}

/** The current time, refreshed every minute. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

const minuteNow = (now: Date) => now.getHours() * 60 + now.getMinutes();
const weekdayShort = (date: Date) => date.toLocaleDateString("en-PH", { weekday: "short" });

/** Keeps a block inside the 6 AM to 11 PM grid and at least MIN_BLOCK minutes tall. */
function visible(span: Span): Span {
  const start = Math.min(Math.max(span.start, DAY_START), DAY_END - MIN_BLOCK);
  return { start, end: Math.min(Math.max(span.end, start + MIN_BLOCK), DAY_END) };
}

interface WeekGridProps {
  days: AgendaDay[];
  /** The student's study hours, in minutes after midnight: free gaps are measured inside them. */
  studyWindow: Span;
  /** Day headers; off for the phone's one-day view, which has its own day buttons. */
  showHead?: boolean;
  onAdd: (date: string, minute: number) => void;
  onOpen: (commitmentId: number) => void;
}

export function WeekGrid({ days, studyWindow, showHead = true, onAdd, onOpen }: WeekGridProps) {
  const now = useNow();
  const todayKey = toDateInput(now);
  const nowMinute = minuteNow(now);
  const showsToday = days.some((day) => day.key === todayKey);
  const nowVisible = showsToday && nowMinute >= DAY_START && nowMinute < DAY_END;
  const columns = { gridTemplateColumns: `3.5rem repeat(${days.length}, minmax(0, 1fr))` };
  const hasDeadlines = days.some((day) => day.items.some((item) => item.kind === "due"));
  const scroller = useRef<HTMLDivElement>(null);
  const firstKey = days[0]?.key;

  // Open at the current hour on this week, else at the start of study hours.
  useEffect(() => {
    const focus = showsToday ? nowMinute : studyWindow.start;
    if (scroller.current) scroller.current.scrollTop = px(Math.max(focus - 60, DAY_START) - DAY_START);
    // Only when the shown days change, not every minute.
  }, [firstKey, days.length]);

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <div ref={scroller} className="max-h-[70dvh] overflow-y-auto overscroll-contain">
        <div className="sticky top-0 z-20 bg-surface">
          {showHead && (
            <div className="grid border-b border-line" style={columns}>
              <div />
              {days.map((day) => {
                const isToday = day.key === todayKey;
                return (
                  <div key={day.key} className="flex justify-center border-l border-line py-2" aria-current={isToday ? "date" : undefined}>
                    <span className={`flex flex-col items-center rounded-md px-3 py-1 ${isToday ? "bg-muted text-accent" : ""}`}>
                      <span className={`text-xs font-medium ${isToday ? "" : "text-ink-soft"}`}>{weekdayShort(day.date)}</span>
                      <span className="num font-display text-2xl font-semibold leading-none">{day.date.getDate()}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
          {hasDeadlines && (
            <div className="grid border-b border-line" style={columns}>
              <span className="label self-center pr-2 text-right !text-xs">Due</span>
              {days.map((day) => (
                <ul key={day.key} className="min-w-0 space-y-1 border-l border-line p-1">
                  {day.items
                    .filter((item) => item.kind === "due")
                    .map((item) => (
                      <li key={item.key} className={`truncate rounded-md border px-1.5 py-0.5 text-xs ${DUE.block} ${DUE.label}`}>
                        <span className="font-semibold">{item.title}</span> <span className="num">· {formatTime(item.start)}</span>
                      </li>
                    ))}
                </ul>
              ))}
            </div>
          )}
        </div>
        <div className="grid" style={columns}>
          <div aria-hidden className="relative" style={{ height: px(DAY_END - DAY_START) }}>
            {HOURS.slice(1).map((minute) =>
              nowVisible && Math.abs(minute - nowMinute) < 15 ? null : (
                <span key={minute} className="num absolute right-2 -translate-y-1/2 text-xs text-ink-soft" style={{ top: px(minute - DAY_START) }}>
                  {hourLabel(minute)}
                </span>
              ),
            )}
            {nowVisible && (
              <span
                className="num absolute right-1 z-10 -translate-y-1/2 rounded-full bg-accent px-1.5 text-[11px] font-semibold leading-5 text-on-accent"
                style={{ top: px(nowMinute - DAY_START) }}
              >
                {formatTime(now).replace(/\s?[AP]M$/, "")}
              </span>
            )}
          </div>
          {days.map((day) => (
            <DayColumn
              key={day.key}
              day={day}
              todayKey={todayKey}
              nowMinute={nowMinute}
              studyWindow={studyWindow}
              onAdd={onAdd}
              onOpen={onOpen}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function DayColumn({
  day,
  todayKey,
  nowMinute,
  studyWindow,
  onAdd,
  onOpen,
}: {
  day: AgendaDay;
  todayKey: string;
  nowMinute: number;
  studyWindow: Span;
  onAdd: (date: string, minute: number) => void;
  onOpen: (commitmentId: number) => void;
}) {
  const isToday = day.key === todayKey;
  const isPast = day.key < todayKey;
  const timed = day.items.filter((item) => item.kind !== "due" && item.end);
  const spans = timed.map((item) => ({ item, ...spanOf(item.start, item.end) }));
  const blocks = placeBlocks(spans.map((span) => ({ ...span, ...visible(span) })));
  const shown: Placed<AgendaItem>[] = [];
  const hidden = new Map<number, Placed<AgendaItem>[]>();
  for (const block of blocks) {
    if (block.columns <= MAX_COLUMNS) shown.push(block);
    else if (block.column < MAX_COLUMNS - 1) shown.push({ ...block, columns: MAX_COLUMNS });
    else hidden.set(block.cluster, [...(hidden.get(block.cluster) ?? []), block]);
  }
  const [more, setMore] = useState<AgendaItem[] | null>(null);
  const from = Math.max(studyWindow.start, DAY_START, isToday ? nowMinute : 0);
  const to = Math.min(studyWindow.end, DAY_END);
  const gaps = isPast ? [] : freeGaps(spans, from, to);

  return (
    <div role="group" aria-label={formatDay(day.date, "long")} className="relative min-w-0 border-l border-line">
      {HOURS.map((minute) => (
        <div
          key={minute}
          aria-hidden
          onClick={() => onAdd(day.key, minute)}
          className={`h-12 cursor-pointer border-line hover:bg-muted/70 ${minute === DAY_START ? "" : "border-t"}`}
        />
      ))}
      {gaps.map((gap) => (
        <p
          key={gap.start}
          className="num pointer-events-none absolute inset-x-0 flex items-center justify-center text-[11px] text-ink-soft"
          style={{ top: px(gap.start - DAY_START), height: px(gap.end - gap.start) }}
        >
          {formatGap(gap.end - gap.start)}
        </p>
      ))}
      {shown.map((block) => (
        <Block key={block.item.key} block={block} ended={isPast || (isToday && (block.item.end ?? "").slice(11, 16) <= minutesToClock(nowMinute))} onOpen={onOpen} />
      ))}
      {[...hidden.values()].map((group) => {
        const start = Math.min(...group.map((block) => block.start));
        const end = Math.max(...group.map((block) => block.end));
        return (
          <button
            key={group[0].item.key}
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setMore(group.map((block) => block.item));
            }}
            className="absolute z-[5] flex items-start justify-center rounded-md border border-line bg-muted pt-1 text-xs font-semibold text-ink hover:bg-line"
            style={{
              top: px(start - DAY_START) + 1,
              height: Math.max(px(end - start) - 2, 20),
              left: `calc(${(((MAX_COLUMNS - 1) / MAX_COLUMNS) * 100).toFixed(4)}% + 2px)`,
              width: `calc(${(100 / MAX_COLUMNS).toFixed(4)}% - 4px)`,
            }}
          >
            +{group.length}
            <span className="sr-only"> more at {formatTime(group[0].item.start)}</span>
          </button>
        );
      })}
      {more && (
        <Dialog open onClose={() => setMore(null)} title={`${formatDay(day.date, "long")}, ${formatTime(more[0].start)}`}>
          <ul className="space-y-2">
            {more.map((item) => (
              <li key={item.key}>
                <MoreItem
                  item={item}
                  onOpen={(id) => {
                    setMore(null);
                    onOpen(id);
                  }}
                />
              </li>
            ))}
          </ul>
        </Dialog>
      )}
      {isToday && nowMinute >= DAY_START && nowMinute < DAY_END && (
        <div aria-hidden className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-accent" style={{ top: px(nowMinute - DAY_START) - 1 }}>
          <span className="absolute -left-1 -top-[5px] h-2 w-2 rounded-full bg-accent" />
        </div>
      )}
    </div>
  );
}

/** One hidden item in the "+N" list: same tones and actions as its block. */
function MoreItem({ item, onOpen }: { item: AgendaItem; onOpen: (commitmentId: number) => void }) {
  const tone = toneOf(item);
  const className = `block w-full rounded-md border px-3 py-2 text-left hover:brightness-95 ${tone.block}`;
  const content = (
    <>
      <span className={`num block text-xs font-semibold ${tone.label}`}>
        {item.kind === "session" ? "Study" : kindLabel(item.commitmentKind)} · {formatTime(item.start)}
        {item.end && ` – ${formatTime(item.end)}`}
      </span>
      <span className="block font-semibold">{item.title}</span>
    </>
  );
  if (item.kind === "session") {
    return (
      <Link to={item.link ?? "/today"} className={className}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" className={className} onClick={() => item.commitmentId !== undefined && onOpen(item.commitmentId)}>
      {content}
    </button>
  );
}

function Block({ block, ended, onOpen }: { block: Placed<AgendaItem>; ended: boolean; onOpen: (commitmentId: number) => void }) {
  const { item } = block;
  const tone = toneOf(item);
  const height = Math.max(px(block.end - block.start) - 2, 20);
  const roomy = height >= 40;
  const style = {
    top: px(block.start - DAY_START) + 1,
    height,
    left: `calc(${(block.column / block.columns) * 100}% + 2px)`,
    width: `calc(${100 / block.columns}% - 4px)`,
  };
  const label = item.kind === "session" ? "Study" : kindLabel(item.commitmentKind);
  const className = `absolute z-[5] overflow-hidden rounded-md border px-1.5 text-left text-ink transition-[filter] hover:brightness-95 ${tone.block} ${
    roomy ? "py-1" : "flex items-center gap-1"
  } ${ended ? "opacity-60" : ""}`;
  const content = (
    <>
      <span className={`num block truncate text-[11px] font-semibold ${tone.label}`}>
        {label} · {formatTime(item.start)}
        <span className="sr-only"> to {item.end ? formatTime(item.end) : ""}</span>
      </span>
      <span className={`font-semibold leading-tight ${roomy ? `text-sm ${height >= 64 ? "line-clamp-2" : "line-clamp-1"}` : "block truncate text-xs"}`}>{item.title}</span>
      {roomy && height >= 72 && item.kind === "session" && <span className="block truncate text-xs text-ink-soft">{item.detail}</span>}
    </>
  );
  if (item.kind === "session") {
    return (
      <Link to={item.link ?? "/today"} className={className} style={style} onClick={(event) => event.stopPropagation()}>
        {content}
      </Link>
    );
  }
  return (
    <button
      type="button"
      className={className}
      style={style}
      onClick={(event) => {
        event.stopPropagation();
        if (item.commitmentId !== undefined) onOpen(item.commitmentId);
      }}
    >
      {content}
    </button>
  );
}

/** Day buttons for the phone's one-day view. */
export function DayStrip({ days, selected, onSelect }: { days: Date[]; selected: string; onSelect: (date: Date) => void }) {
  const todayKey = toDateInput(new Date());
  return (
    <div role="group" aria-label="Day" className="mb-3 grid grid-cols-7 gap-1">
      {days.map((date) => {
        const key = toDateInput(date);
        const active = key === selected;
        return (
          <button
            key={key}
            type="button"
            aria-pressed={active}
            aria-label={formatDay(date, "long")}
            onClick={() => onSelect(date)}
            className={`flex min-h-14 flex-col items-center justify-center rounded-md border ${
              active ? "border-ink bg-ink text-surface" : `border-line bg-surface ${key === todayKey ? "text-accent" : ""}`
            }`}
          >
            <span className="text-[11px] font-medium">{weekdayShort(date).slice(0, 3)}</span>
            <span className="num font-display text-lg font-semibold leading-tight">{date.getDate()}</span>
          </button>
        );
      })}
    </div>
  );
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const CHIPS = 3;

/** Month grid; `compact` (phones) shows dots instead of chips. Picking a day opens it in the week view. */
export function MonthGrid({
  days,
  month,
  compact,
  onPick,
}: {
  days: AgendaDay[];
  month: number;
  compact: boolean;
  onPick: (date: Date) => void;
}) {
  const todayKey = toDateInput(new Date());
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <div aria-hidden className="grid grid-cols-7 border-b border-line">
        {WEEKDAYS.map((name) => (
          <span key={name} className="label py-2 text-center !text-xs">
            {compact ? name.slice(0, 1) : name}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day, index) => {
          const isToday = day.key === todayKey;
          const inMonth = day.date.getMonth() === month;
          const items = [...day.items].sort((a, b) => Number(b.kind === "due") - Number(a.kind === "due") || a.start.localeCompare(b.start));
          const dueCount = items.filter((item) => item.kind === "due").length;
          const count = items.length;
          const summary = count === 0 ? "nothing scheduled" : `${count} item${count === 1 ? "" : "s"}${dueCount ? `, ${dueCount} due` : ""}`;
          return (
            <button
              key={day.key}
              type="button"
              onClick={() => onPick(day.date)}
              aria-label={`${formatDay(day.date, "long")}: ${summary}`}
              aria-current={isToday ? "date" : undefined}
              className={`flex min-h-16 min-w-0 flex-col items-stretch gap-1 border-line p-1 text-left align-top hover:bg-muted/70 md:min-h-28 md:p-1.5 ${
                index % 7 ? "border-l" : ""
              } ${index >= 7 ? "border-t" : ""} ${inMonth ? "" : "bg-muted/50 text-ink-soft"}`}
            >
              <span
                className={`num font-display flex h-7 w-7 items-center justify-center self-center rounded-full text-base font-semibold md:self-start ${
                  isToday ? "bg-accent text-on-accent" : ""
                }`}
              >
                {day.date.getDate()}
              </span>
              {compact ? (
                <span className="flex flex-wrap justify-center gap-0.5">
                  {items.slice(0, 4).map((item) => (
                    <span key={item.key} className={`h-1.5 w-1.5 rounded-full ${toneOf(item).dot}`} />
                  ))}
                </span>
              ) : (
                <>
                  {items.slice(0, CHIPS).map((item) => {
                    const tone = toneOf(item);
                    return (
                      <span
                        key={item.key}
                        className={`flex min-w-0 items-center gap-1 rounded border px-1 text-[11px] leading-5 ${tone.block} ${
                          item.kind === "due" ? `font-semibold ${tone.label}` : "text-ink"
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`} />
                        <span className="truncate">{item.title}</span>
                      </span>
                    );
                  })}
                  {count > CHIPS && <span className="px-1 text-[11px] text-ink-soft">+{count - CHIPS} more</span>}
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

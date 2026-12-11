import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon, TrashIcon } from "../components/Icons";
import { DayStrip, WeekGrid, useMediaQuery } from "../components/PlanCalendar";
import { DayList, KIND_ICON, TrialLegend, TrialMonth, dayTitle } from "../components/PlanMonth";
import { LEGEND } from "../components/tones";
import { CommitmentDialog, KIND_OPTIONS, RequirementDialog } from "../components/PlanDialogs";
import {
  Button,
  EmptyState,
  Pill,
  QueryBoundary,
  Row,
  SectionTitle,
  Segmented,
  errorMessage,
  useInvalidate,
  useToast,
} from "../components/ui";
import { buildAgenda } from "../lib/agenda";
import { del, patch, post, request, type Commitment, type Requirement, type Schedule } from "../lib/api";
import { useMe } from "../lib/auth";
import { DAY_END, DAY_START, monthRange, startOfWeek } from "../lib/calendar";
import { addDays, formatDateTime, formatDay, formatTime, minutesToClock, startOfDay, toDateInput, toNaiveIso } from "../lib/time";

const kindLabel = (kind: string) => KIND_OPTIONS.find((o) => o.value === kind)?.label ?? kind;

function Commitments() {
  const [editing, setEditing] = useState<Commitment | null>(null);
  const commitments = useQuery({ queryKey: ["commitments"], queryFn: () => request<Commitment[]>("/commitments") });
  const today = toDateInput(new Date());
  const now = toNaiveIso(new Date());
  // Tap a row to edit it; Delete is inside the edit dialog (feature 15).
  const row = (c: Commitment) => {
    const KindIcon = KIND_ICON[c.kind];
    return (
      <li key={c.id}>
        <Row
          flat
          onClick={() => setEditing(c)}
          icon={<KindIcon />}
          title={<span className="min-w-0 truncate">{c.title}</span>}
          sub={`${kindLabel(c.kind)}${c.repeat_weekly && c.repeat_until ? ` · until ${formatDay(`${c.repeat_until}T00:00:00`, "short")}` : ""}`}
          pills={
            <Pill>
              {c.repeat_weekly ? `Every ${formatDay(c.start_at, "short").split(",")[0]}` : formatDay(c.start_at, "short")} ·{" "}
              {formatTime(c.start_at)}
            </Pill>
          }
        />
      </li>
    );
  };
  const group = (title: string, items: Commitment[]) =>
    items.length > 0 && (
      <div>
        <h3 className="mb-1 text-sm font-semibold text-ink-soft">{title}</h3>
        <ul className="divide-y divide-line border-y border-line">{items.map(row)}</ul>
      </div>
    );
  return (
    <section aria-labelledby="commitments-heading">
      <SectionTitle>
        <span id="commitments-heading">Classes, training and games</span>
      </SectionTitle>
      <QueryBoundary query={commitments}>
        {(items) =>
          items.length === 0 ? (
            <EmptyState title="Nothing added yet">Add your class, training and game times so study sessions never collide with them.</EmptyState>
          ) : (
            (() => {
              const ongoing = (c: Commitment) => !c.repeat_until || c.repeat_until >= today;
              const weekly = items.filter((c) => c.repeat_weekly && ongoing(c));
              const coming = items
                .filter((c) => !c.repeat_weekly && c.end_at >= now)
                .sort((a, b) => a.start_at.localeCompare(b.start_at));
              const past = items
                .filter((c) => (c.repeat_weekly ? !ongoing(c) : c.end_at < now))
                .sort((a, b) => b.start_at.localeCompare(a.start_at));
              return (
                <div className="space-y-5">
                  {group("Weekly", weekly)}
                  {group("Coming up", coming)}
                  {past.length > 0 && (
                    <details>
                      <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-ink-soft">
                        Past ({past.length})
                      </summary>
                      <ul className="divide-y divide-line border-y border-line">{past.map(row)}</ul>
                    </details>
                  )}
                </div>
              );
            })()
          )
        }
      </QueryBoundary>
      {editing && <CommitmentDialog key={editing.id} open initial={editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

function Deadlines() {
  const invalidate = useInvalidate();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const requirements = useQuery({ queryKey: ["requirements"], queryFn: () => request<Requirement[]>("/requirements") });
  const refresh = () => invalidate("schedule", "requirements", "recommendation");
  const toggle = useMutation({
    mutationFn: (r: Requirement) => patch(`/requirements/${r.id}`, { done: !r.done }),
    onSuccess: refresh,
    onError: (caught) => toast(errorMessage(caught), "error"),
  });
  const remove = useMutation({
    mutationFn: (id: number) => del(`/requirements/${id}`),
    onSuccess: refresh,
    onError: (caught) => toast(errorMessage(caught), "error"),
  });
  return (
    <section aria-labelledby="deadlines-heading">
      <SectionTitle action={<Button variant="secondary" onClick={() => setAdding(true)}>Add deadline</Button>}>
        <span id="deadlines-heading">Deadlines</span>
      </SectionTitle>
      <QueryBoundary query={requirements}>
        {(items) =>
          items.length === 0 ? (
            <EmptyState title="No deadlines">Tasks and submissions you add show up here and in your plan.</EmptyState>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {items.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                  <label className="flex min-h-11 min-w-0 items-center gap-3">
                    <input type="checkbox" className="size-5 shrink-0 accent-ink" checked={r.done} onChange={() => toggle.mutate(r)} />
                    <span className="min-w-0">
                      <span className={`block truncate ${r.done ? "text-ink-soft line-through" : "font-semibold"}`}>{r.title}</span>
                      <span className="block text-sm text-ink-soft">{formatDateTime(r.due_at)}</span>
                    </span>
                  </label>
                  {/* A quiet icon on the same line instead of a crimson word (feature 15 follow-up). */}
                  <button
                    type="button"
                    aria-label={`Delete ${r.title}`}
                    title="Delete"
                    onClick={() => {
                      if (window.confirm(`Delete "${r.title}"?`)) remove.mutate(r.id);
                    }}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-soft hover:bg-muted hover:text-ink"
                  >
                    <TrashIcon className="h-5 w-5" />
                  </button>
                </li>
              ))}
            </ul>
          )
        }
      </QueryBoundary>
      {adding && <RequirementDialog open onClose={() => setAdding(false)} />}
    </section>
  );
}

type View = "week" | "month";
const VIEW_OPTIONS: { value: View; label: string }[] = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
];
type Adding = { date: string; start: string; end: string } | "blank" | null;

const shortDate = (date: Date) => date.toLocaleDateString("en-PH", { month: "short", day: "numeric" });

/** "Dec 6 – 12, 2026", or "Dec 27 – Jan 2, 2027" across months. */
function weekLabel(from: Date): string {
  const to = addDays(from, 6);
  const end = to.getMonth() === from.getMonth() ? String(to.getDate()) : shortDate(to);
  return `${shortDate(from)} – ${end}, ${to.getFullYear()}`;
}

export function PlanPage() {
  const invalidate = useInvalidate();
  const toast = useToast();
  const me = useMe();
  const wide = useMediaQuery("(min-width: 768px)");
  const today = useMemo(() => startOfDay(new Date()), []);
  const [view, setView] = useState<View>("month");
  const [anchor, setAnchor] = useState(today);
  const [selected, setSelected] = useState(today);
  const [adding, setAdding] = useState<Adding>(null);
  const [openId, setOpenId] = useState<number | null>(null);

  const { from, days } = view === "month" ? monthRange(anchor) : { from: startOfWeek(anchor), days: 7 };
  const schedule = useQuery({
    queryKey: ["schedule", "plan", toNaiveIso(from), days],
    queryFn: () => request<Schedule>(`/schedule?start=${toNaiveIso(from)}&end=${toNaiveIso(addDays(from, days))}`),
  });
  const commitments = useQuery({ queryKey: ["commitments"], queryFn: () => request<Commitment[]>("/commitments") });
  const replan = useMutation({
    mutationFn: () => post<{ placed: number }>("/schedule/replan"),
    onSuccess: async (result) => {
      toast(result.placed > 0 ? `Placed ${result.placed} session${result.placed === 1 ? "" : "s"}` : "Nothing needed re-planning");
      await invalidate("schedule", "recommendation");
    },
    onError: (caught) => toast(errorMessage(caught), "error"),
  });
  const unplaced = schedule.data?.sessions.filter((s) => s.status === "needs_reschedule") ?? [];
  const opened = commitments.data?.find((c) => c.id === openId);
  const studyWindow = { start: me.data?.study_window_start ?? DAY_START, end: me.data?.study_window_end ?? DAY_END };

  // Month moves a month; week moves a week on laptops and a day on phones.
  const step = view === "month" ? "month" : wide ? "week" : "day";
  const move = (direction: 1 | -1) => {
    if (step === "month") {
      const first = new Date(anchor.getFullYear(), anchor.getMonth() + direction, 1);
      setAnchor(first);
      setSelected(first.getMonth() === today.getMonth() && first.getFullYear() === today.getFullYear() ? today : first);
    } else setAnchor(addDays(anchor, direction * (step === "week" ? 7 : 1)));
  };
  const title =
    view === "month"
      ? anchor.toLocaleDateString("en-PH", { month: "long", year: "numeric" })
      : wide
        ? weekLabel(from)
        : formatDay(anchor, "long");
  const addAt = (date: string, minute: number) =>
    setAdding({ date, start: minutesToClock(minute), end: minutesToClock(Math.min(minute + 60, 23 * 60 + 59)) });
  const changeView = (next: View) => {
    if (next === "week") setAnchor(selected);
    else setSelected(anchor);
    setView(next);
  };
  const goToday = () => {
    setAnchor(today);
    setSelected(today);
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex min-w-0 items-center">
          <h1 className="num text-2xl font-extrabold [font-stretch:100%] sm:text-3xl md:text-4xl">
            <span className="sr-only">Plan: </span>
            <span aria-live="polite">{title}</span>
          </h1>
          <button
            type="button"
            aria-label={`Previous ${step}`}
            onClick={() => move(-1)}
            className="ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-accent hover:bg-surface"
          >
            <ChevronLeftIcon className="h-7 w-7" />
          </button>
          <button
            type="button"
            aria-label={`Next ${step}`}
            onClick={() => move(1)}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-accent hover:bg-surface"
          >
            <ChevronRightIcon className="h-7 w-7" />
          </button>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 md:ml-auto md:w-auto">
          <Segmented label="Calendar view" options={VIEW_OPTIONS} value={view} onChange={changeView} />
          <Button variant="secondary" className="max-sm:px-3" onClick={goToday}>
            Today
          </Button>
          <Button variant="secondary" loading={replan.isPending} onClick={() => replan.mutate()}>
            Re-plan
          </Button>
          <Button className="max-md:hidden" onClick={() => setAdding("blank")}>
            <PlusIcon className="h-5 w-5" />
            Add commitment
          </Button>
        </div>
      </div>

      <div className="space-y-10">
        <section aria-label="Calendar">
          {unplaced.length > 0 && (
            <p role="status" className="mb-3 rounded-md bg-danger-soft px-3 py-2 font-semibold text-danger">
              {unplaced.length} study session{unplaced.length === 1 ? " needs" : "s need"} a new time. Press Re-plan to place{" "}
              {unplaced.length === 1 ? "it" : "them"}.{unplaced.map((s) => ` ${s.topic_name}`).join(",")}
            </p>
          )}
          {view === "week" && !wide && (
            <DayStrip
              days={Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(anchor), i))}
              selected={toDateInput(anchor)}
              onSelect={setAnchor}
            />
          )}
          <QueryBoundary query={schedule}>
            {(data) => {
              const agenda = buildAgenda(data, from, days);
              if (view === "month") {
                const day = agenda.find((entry) => entry.key === toDateInput(selected));
                return (
                  <>
                    <TrialMonth days={agenda} month={anchor.getMonth()} selected={toDateInput(selected)} compact={!wide} onSelect={setSelected} />
                    <TrialLegend />
                    {day && (
                      <div className="mt-8">
                        <DayList title={dayTitle(day.date)} items={day.items} onOpen={setOpenId} />
                      </div>
                    )}
                  </>
                );
              }
              const shown = wide ? agenda : agenda.filter((day) => day.key === toDateInput(anchor));
              return <WeekGrid days={shown} studyWindow={studyWindow} showHead={wide} onAdd={addAt} onOpen={setOpenId} />;
            }}
          </QueryBoundary>
          {view === "week" && (
            <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-ink-soft">
              {LEGEND.map(({ label, tone }) => (
                <li key={label} className="flex items-center gap-1.5">
                  <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${tone.dot}`} />
                  {label}
                </li>
              ))}
              <li>Tap an empty hour to add a commitment there.</li>
            </ul>
          )}
        </section>
        <div className="grid gap-10 lg:grid-cols-2">
          <Commitments />
          <Deadlines />
        </div>
      </div>
      <button
        type="button"
        aria-label="Add commitment"
        onClick={() => setAdding("blank")}
        className="fixed bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-accent-fill text-on-accent shadow-[0_6px_16px_rgb(0_0_0/0.5)] md:hidden"
      >
        <PlusIcon className="h-7 w-7" />
      </button>
      {adding && (
        <CommitmentDialog open preset={adding === "blank" ? undefined : adding} onClose={() => setAdding(null)} />
      )}
      {opened && <CommitmentDialog key={opened.id} open initial={opened} onClose={() => setOpenId(null)} />}
    </div>
  );
}

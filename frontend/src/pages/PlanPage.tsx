import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from "../components/Icons";
import { PageBand } from "../components/PageBand";
import { DayStrip, MonthGrid, WeekGrid, useMediaQuery } from "../components/PlanCalendar";
import { LEGEND } from "../components/tones";
import { CommitmentDialog, KIND_OPTIONS, RequirementDialog } from "../components/PlanDialogs";
import {
  Button,
  EmptyState,
  QueryBoundary,
  SectionTitle,
  errorMessage,
  useInvalidate,
  useToast,
} from "../components/ui";
import { buildAgenda } from "../lib/agenda";
import { del, patch, post, request, type Commitment, type Requirement, type Schedule } from "../lib/api";
import { useMe } from "../lib/auth";
import { DAY_END, DAY_START, monthRange, startOfWeek } from "../lib/calendar";
import { addDays, formatDateTime, formatDay, minutesToClock, startOfDay, toDateInput, toNaiveIso } from "../lib/time";

const kindLabel = (kind: string) => KIND_OPTIONS.find((o) => o.value === kind)?.label ?? kind;

function Commitments() {
  const invalidate = useInvalidate();
  const toast = useToast();
  const [editing, setEditing] = useState<Commitment | null>(null);
  const commitments = useQuery({ queryKey: ["commitments"], queryFn: () => request<Commitment[]>("/commitments") });
  const remove = useMutation({
    mutationFn: (id: number) => del(`/commitments/${id}`),
    onSuccess: () => invalidate("schedule", "commitments", "recommendation"),
    onError: (caught) => toast(errorMessage(caught), "error"),
  });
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
            <ul className="divide-y divide-line border-y border-line">
              {items.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="font-medium">{c.title}</p>
                    <p className="text-sm text-ink-soft">
                      {kindLabel(c.kind)} · {c.repeat_weekly ? `Every ${formatDay(c.start_at, "short").split(",")[0]}` : formatDateTime(c.start_at)}
                      {c.repeat_weekly && c.repeat_until ? ` until ${c.repeat_until}` : ""}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" onClick={() => setEditing(c)} aria-label={`Edit ${c.title}`}>
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      aria-label={`Delete ${c.title}`}
                      onClick={() => {
                        if (window.confirm(`Delete "${c.title}"?`)) remove.mutate(c.id);
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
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
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <label className="flex min-h-11 min-w-0 items-center gap-3">
                    <input type="checkbox" className="size-5 accent-ink" checked={r.done} onChange={() => toggle.mutate(r)} />
                    <span className={r.done ? "text-ink-soft line-through" : "font-semibold"}>
                      {r.title} <span className="font-normal text-ink-soft">· {formatDateTime(r.due_at)}</span>
                    </span>
                  </label>
                  <Button
                    variant="ghost"
                    aria-label={`Delete ${r.title}`}
                    onClick={() => {
                      if (window.confirm(`Delete "${r.title}"?`)) remove.mutate(r.id);
                    }}
                  >
                    Delete
                  </Button>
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
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(today);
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
    if (step === "month") setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() + direction, 1));
    else setAnchor(addDays(anchor, direction * (step === "week" ? 7 : 1)));
  };
  const title =
    view === "month"
      ? anchor.toLocaleDateString("en-PH", { month: "long", year: "numeric" })
      : wide
        ? weekLabel(from)
        : formatDay(anchor, "long");
  const addAt = (date: string, minute: number) =>
    setAdding({ date, start: minutesToClock(minute), end: minutesToClock(Math.min(minute + 60, 23 * 60 + 59)) });
  const pick = (date: Date) => {
    setAnchor(date);
    setView("week");
  };

  return (
    <div>
      <PageBand compact>
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="font-display text-3xl lg:text-4xl">Plan</h1>
          <p aria-live="polite" className="num font-display text-lg font-semibold text-ink-soft">
            {title}
          </p>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Calendar view" className="inline-flex rounded-full border border-line bg-muted p-1">
            {(["week", "month"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={view === option}
                onClick={() => setView(option)}
                className={`min-h-9 rounded-full px-3 text-sm font-medium sm:px-4 ${
                  view === option ? "bg-surface text-ink shadow-sm" : "text-ink-soft hover:text-ink"
                }`}
              >
                {option === "week" ? "Week" : "Month"}
              </button>
            ))}
          </div>
          <Button variant="secondary" className="max-sm:px-3" onClick={() => setAnchor(today)}>
            Today
          </Button>
          <Button variant="secondary" className="!px-3" aria-label={`Previous ${step}`} onClick={() => move(-1)}>
            <ChevronLeftIcon className="h-5 w-5" />
          </Button>
          <Button variant="secondary" className="!px-3" aria-label={`Next ${step}`} onClick={() => move(1)}>
            <ChevronRightIcon className="h-5 w-5" />
          </Button>
          <div className="flex w-full gap-2 sm:ml-auto sm:w-auto">
            <Button variant="secondary" loading={replan.isPending} onClick={() => replan.mutate()}>
              Re-plan
            </Button>
            <Button className="max-sm:flex-1" onClick={() => setAdding("blank")}>
              <PlusIcon className="h-5 w-5" />
              Add commitment
            </Button>
          </div>
        </div>
      </PageBand>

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
              if (view === "month") return <MonthGrid days={agenda} month={anchor.getMonth()} compact={!wide} onPick={pick} />;
              const shown = wide ? agenda : agenda.filter((day) => day.key === toDateInput(anchor));
              return <WeekGrid days={shown} studyWindow={studyWindow} showHead={wide} onAdd={addAt} onOpen={setOpenId} />;
            }}
          </QueryBoundary>
          <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-ink-soft">
            {LEGEND.map(({ label, tone }) => (
              <li key={label} className="flex items-center gap-1.5">
                <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${tone.dot}`} />
                {label}
              </li>
            ))}
            {view === "week" && <li>Tap an empty hour to add a commitment there.</li>}
          </ul>
        </section>
        <div className="grid gap-10 lg:grid-cols-2">
          <Commitments />
          <Deadlines />
        </div>
      </div>
      {adding && (
        <CommitmentDialog open preset={adding === "blank" ? undefined : adding} onClose={() => setAdding(null)} />
      )}
      {opened && <CommitmentDialog key={opened.id} open initial={opened} onClose={() => setOpenId(null)} />}
    </div>
  );
}

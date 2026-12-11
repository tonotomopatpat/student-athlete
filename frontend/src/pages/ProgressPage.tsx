import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useSubjectColor } from "../components/useSubjectColor";
import { ChartIcon } from "../components/Icons";
import { WeekLoadChart } from "../components/WeekLoadChart";
import {
  ACTIVITY_LABEL,
  Mastery,
  PageHeader,
  Pill,
  QueryBoundary,
  SectionTitle,
  subjectVar,
} from "../components/ui";
import { request, type ProgressHistory, type ProgressTopic, type Recommendation, type Schedule } from "../lib/api";
import { addDays, formatDateTime, toNaiveIso } from "../lib/time";
import { lastWeeks, weekLoads, type StudyDone } from "../lib/weekLoad";

function MasteryChart({ topicId }: { topicId: number }) {
  const history = useQuery({
    queryKey: ["progress", "history", topicId],
    queryFn: () => request<ProgressHistory>(`/progress/topics/${topicId}`),
  });
  return (
    <QueryBoundary query={history}>
      {({ points }) => {
        if (points.length < 2) return <p className="py-2 text-ink-soft">Answer a few more questions to see a trend.</p>;
        const width = 320;
        const height = 120;
        const x = (i: number) => (i / (points.length - 1)) * width;
        const y = (m: number) => height - m * height;
        const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.mastery).toFixed(1)}`).join(" ");
        const last = points[points.length - 1];
        return (
          <figure className="py-2">
            <svg
              viewBox={`-4 -4 ${width + 8} ${height + 8}`}
              className="w-full max-w-md overflow-visible"
              role="img"
              aria-label={`Mastery over ${points.length} answers, from ${Math.round(points[0].mastery * 100)}% to ${Math.round(last.mastery * 100)}%`}
            >
              <line x1="0" x2={width} y1={y(0.95)} y2={y(0.95)} stroke="var(--color-danger)" strokeDasharray="4 4" />
              <path d={path} fill="none" stroke="var(--color-accent)" strokeWidth="3" strokeLinejoin="round" />
              {points.map((p, i) => (
                <circle key={i} cx={x(i)} cy={y(p.mastery)} r="3.5" fill={p.correct ? "var(--color-ok)" : "var(--color-danger)"} />
              ))}
            </svg>
            <figcaption className="text-sm text-ink-soft">Each dot is an answer (green correct, red wrong). Dashed line is the 95% mastery threshold.</figcaption>
          </figure>
        );
      }}
    </QueryBoundary>
  );
}

function Topics({ topics }: { topics: ProgressTopic[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const colorOf = useSubjectColor();
  const mastered = topics.filter((t) => t.mastered).length;
  const subjects = [...new Set(topics.map((t) => t.subject_name))];
  return (
    <div className="space-y-8">
      <p className="num text-ink-soft">
        {mastered} of {topics.length} topics mastered. A topic counts as mastered at 95%.
      </p>
      {subjects.map((subject) => (
        <section key={subject} aria-label={subject}>
          <h2 className="mb-3 flex items-center gap-3 text-xl font-bold [font-stretch:100%]">
            <span
              aria-hidden
              className="subject-fill h-4 w-4 shrink-0 rounded-sm"
              style={subjectVar(colorOf({ topicId: topics.find((t) => t.subject_name === subject)!.topic_id }) ?? "var(--color-ink)")}
            />
            {subject}
          </h2>
          <ul className="divide-y divide-line rounded-xl bg-surface px-4 md:px-5">
            {topics
              .filter((t) => t.subject_name === subject)
              .map((t) => {
                const expanded = open === t.topic_id;
                return (
                  <li key={t.topic_id} className="py-3">
                    <button
                      type="button"
                      className="grid min-h-11 w-full gap-2 text-left sm:grid-cols-[minmax(0,1fr)_14rem_9rem] sm:items-center sm:gap-4"
                      aria-expanded={expanded}
                      onClick={() => setOpen(expanded ? null : t.topic_id)}
                    >
                      <span className="font-bold">{t.topic_name}</span>
                      <Mastery value={t.mastery} label={`${t.topic_name} mastery`} color={colorOf({ topicId: t.topic_id })} />
                      <span className="flex gap-2 sm:justify-end">
                        <Pill>
                          {t.correct}/{t.responses} correct
                        </Pill>
                        {/* Drawn as a button, so it doesn't read as a tag (feature 15). */}
                        <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-line px-3 text-sm font-medium">
                          <ChartIcon className="h-4 w-4" />
                          {expanded ? "Hide trend" : "Trend"}
                        </span>
                      </span>
                    </button>
                    {expanded && <MasteryChart topicId={t.topic_id} />}
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </div>
  );
}

const STATUS_LABEL = { completed: "Done", skipped: "Skipped", started: "Started", pending: "Pending" } as const;

function History() {
  const history = useQuery({ queryKey: ["recommendation", "history"], queryFn: () => request<Recommendation[]>("/recommendations?limit=10") });
  return (
    <QueryBoundary query={history}>
      {(items) =>
        items.length === 0 ? null : (
          <section aria-labelledby="history-heading">
            <SectionTitle>
              <span id="history-heading">Recent activities</span>
            </SectionTitle>
            <ul className="divide-y divide-line rounded-xl bg-surface px-4 md:px-5">
              {items.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-bold">
                      {ACTIVITY_LABEL[r.activity_type]}: {r.topic_name}
                    </p>
                    <p className="text-sm text-ink-soft">{formatDateTime(r.created_at)}</p>
                  </div>
                  <Pill soft>{STATUS_LABEL[r.status]}</Pill>
                </li>
              ))}
            </ul>
          </section>
        )
      }
    </QueryBoundary>
  );
}

function WeekLoad() {
  const weeks = lastWeeks(new Date(), 8);
  const range = `start=${toNaiveIso(weeks[0])}&end=${toNaiveIso(addDays(weeks[weeks.length - 1], 7))}`;
  const load = useQuery({
    queryKey: ["week-load", range],
    queryFn: async () => {
      const [schedule, done] = await Promise.all([
        request<Schedule>(`/schedule?${range}`),
        request<StudyDone[]>(`/progress/study-done?${range}`),
      ]);
      return weekLoads(weeks, schedule.commitments, done);
    },
  });
  return <QueryBoundary query={load}>{(loads) => <WeekLoadChart loads={loads} />}</QueryBoundary>;
}

export function ProgressPage() {
  const progress = useQuery({ queryKey: ["progress"], queryFn: () => request<ProgressTopic[]>("/progress") });
  return (
    <div className="space-y-8">
      <PageHeader title="Progress" />
      <WeekLoad />
      <QueryBoundary query={progress}>
        {(topics) =>
          topics.length === 0 ? (
            <p className="text-ink-soft">
              No answers yet. Take a starting quiz from{" "}
              <Link to="/today" className="text-accent underline underline-offset-2">
                Today
              </Link>
              .
            </p>
          ) : (
            <Topics topics={topics} />
          )
        }
      </QueryBoundary>
      <History />
    </div>
  );
}

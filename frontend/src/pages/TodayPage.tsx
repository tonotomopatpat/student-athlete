import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CourseCard } from "../components/CourseCard";
import { topicAction } from "../components/CourseLayout";
import { Timeline } from "../components/Timeline";
import { ACTIVITY_LABEL, Button, FormError, LinkButton, Mastery, QueryBoundary, errorMessage, useInvalidate } from "../components/ui";
import { buildAgenda } from "../lib/agenda";
import { post, request, type Recommendation, type Schedule, type SubjectDetail } from "../lib/api";
import { formatDateTime, formatDay, startOfDay, toNaiveIso } from "../lib/time";

function StudyNext({ recommendation }: { recommendation: Recommendation | null }) {
  const invalidate = useInvalidate();
  const [error, setError] = useState<string | null>(null);
  const getNext = useMutation({
    mutationFn: () => post<Recommendation>("/recommendations/next"),
    onSuccess: () => invalidate("recommendation", "schedule"),
    onError: (caught) => setError(errorMessage(caught)),
  });
  const skip = useMutation({
    mutationFn: (id: number) => post(`/recommendations/${id}/skip`),
    onSuccess: () => invalidate("recommendation", "schedule", "progress"),
    onError: (caught) => setError(errorMessage(caught)),
  });

  if (!recommendation) {
    return (
      <div className="space-y-3">
        <p className="text-ink-soft">No activity picked yet.</p>
        <FormError message={error} />
        <Button loading={getNext.isPending} onClick={() => { setError(null); getNext.mutate(); }}>
          Get my next activity
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="text-lg font-semibold leading-snug">{recommendation.topic_name}</p>
        <p className="text-sm text-ink-soft">{recommendation.subject_name}</p>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-ink-soft">Activity</dt>
        <dd>
          {ACTIVITY_LABEL[recommendation.activity_type]}, <span className="num">{recommendation.duration_minutes} min</span>
        </dd>
        <dt className="text-ink-soft">When</dt>
        <dd role="status">{recommendation.start_at ? formatDateTime(recommendation.start_at) : "No free slot yet"}</dd>
        <dt className="text-ink-soft">Why</dt>
        <dd>
          {recommendation.reason}
        </dd>
      </dl>
      <FormError message={error} />
      <div className="flex flex-wrap gap-2">
        <LinkButton to={`/activity/${recommendation.id}`}>{recommendation.status === "started" ? "Continue" : "Start"}</LinkButton>
        <Button variant="secondary" loading={skip.isPending} onClick={() => { setError(null); skip.mutate(recommendation.id); }}>
          Not now
        </Button>
      </div>
    </div>
  );
}

function WeakestTopics({ subjects }: { subjects: SubjectDetail[] }) {
  const topics = subjects
    .flatMap((subject) => subject.topics)
    .filter((topic) => !topic.mastered)
    .sort((a, b) => (a.mastery ?? -1) - (b.mastery ?? -1))
    .slice(0, 5);
  if (topics.length === 0) return <p className="text-ink-soft">Every topic is mastered.</p>;
  return (
    <ul className="divide-y divide-line border-y border-line">
      {topics.map((topic) => {
        const action = topicAction(topic);
        return (
          <li key={topic.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_14rem_6rem] sm:items-center sm:gap-4">
            <div className="min-w-0">
              <Link to={`/learn/topics/${topic.id}`} className="font-medium hover:underline">
                {topic.name}
              </Link>
              <p className="truncate text-sm text-ink-soft">{topic.subject_name}</p>
            </div>
            <Mastery value={topic.diagnostic_done ? topic.mastery : null} label={`${topic.name} mastery`} />
            <Link to={action.to} className="text-sm font-medium text-accent hover:underline sm:text-right">
              {action.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function TodayPage() {
  const now = useMemo(() => new Date(), []);
  const from = startOfDay(now);
  const overview = useQuery({ queryKey: ["overview"], queryFn: () => request<SubjectDetail[]>("/overview") });
  const current = useQuery({
    queryKey: ["recommendation", "current"],
    queryFn: () => request<Recommendation | null>("/recommendations/current"),
  });
  const schedule = useQuery({
    queryKey: ["schedule", "today", toNaiveIso(from)],
    queryFn: () => request<Schedule>(`/schedule?start=${toNaiveIso(from)}&end=${toNaiveIso(new Date(from.getTime() + 2 * 86_400_000))}`),
  });

  return (
    <div className="space-y-10">
      <h1 className="text-2xl">{formatDay(now, "long")}</h1>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_26rem]">
        <section aria-labelledby="schedule-heading">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="schedule-heading" className="text-lg">
              Schedule
            </h2>
            <Link to="/plan" className="text-sm text-accent hover:underline">
              Edit classes and training
            </Link>
          </div>
          <QueryBoundary query={schedule}>{(data) => <Timeline days={buildAgenda(data, from, 2)} />}</QueryBoundary>
        </section>

        <section aria-labelledby="next-heading" className="lg:border-l lg:border-line lg:pl-8">
          <h2 id="next-heading" className="mb-3 text-lg">
            Study next
          </h2>
          <QueryBoundary query={overview}>
            {(subjects) =>
              subjects.length === 0 ? (
                <div className="space-y-3">
                  <p className="text-ink-soft">You are not enrolled in any subject.</p>
                  <LinkButton to="/learn">Choose subjects</LinkButton>
                </div>
              ) : (
                <QueryBoundary query={current}>{(recommendation) => <StudyNext recommendation={recommendation} />}</QueryBoundary>
              )
            }
          </QueryBoundary>
        </section>
      </div>

      <QueryBoundary query={overview}>
        {(subjects) =>
          subjects.length > 0 && (
            <section aria-labelledby="subjects-heading">
              <div className="mb-3 flex items-baseline justify-between">
                <h2 id="subjects-heading" className="text-lg">
                  Your subjects
                </h2>
                <Link to="/learn" className="text-sm text-accent hover:underline">
                  All subjects
                </Link>
              </div>
              <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {subjects.map((subject) => (
                  <CourseCard key={subject.id} subject={subject} detail={subject} />
                ))}
              </ul>
            </section>
          )
        }
      </QueryBoundary>

      <QueryBoundary query={overview}>
        {(subjects) =>
          subjects.length > 0 && (
            <section aria-labelledby="weak-heading">
              <div className="mb-3 flex items-baseline justify-between">
                <h2 id="weak-heading" className="text-lg">
                  Weakest topics
                </h2>
                <Link to="/progress" className="text-sm text-accent hover:underline">
                  All progress
                </Link>
              </div>
              <WeakestTopics subjects={subjects} />
            </section>
          )
        }
      </QueryBoundary>
    </div>
  );
}

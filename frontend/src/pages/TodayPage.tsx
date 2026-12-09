import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { averageMastery, subjectColor } from "../components/CourseCard";
import { topicAction } from "../components/CourseLayout";
import { Panel, Surface } from "../components/Layout";
import { PageBand } from "../components/PageBand";
import { Timeline } from "../components/Timeline";
import { useSubjectColor } from "../components/useSubjectColor";
import { ACTIVITY_LABEL, Button, FormError, LinkButton, Mastery, QueryBoundary, errorMessage, subjectVar, useInvalidate } from "../components/ui";
import { buildAgenda, summarizeDay } from "../lib/agenda";
import { post, request, type Recommendation, type Schedule, type SubjectDetail, type Topic } from "../lib/api";
import { splitTopics } from "../lib/topics";
import { formatDateTime, formatDay, startOfDay, toNaiveIso } from "../lib/time";

function StudyNext({ recommendation }: { recommendation: Recommendation | null }) {
  const invalidate = useInvalidate();
  const [error, setError] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<string | null>(null);
  const skippedMessage = useRef<HTMLParagraphElement>(null);
  const colorOf = useSubjectColor();
  const getNext = useMutation({
    mutationFn: () => post<Recommendation>("/recommendations/next"),
    onSuccess: () => invalidate("recommendation", "schedule"),
    onError: (caught) => setError(errorMessage(caught)),
  });
  const skip = useMutation({
    mutationFn: (item: Recommendation) => post(`/recommendations/${item.id}/skip`),
    onSuccess: (_data, item) => {
      setSkipped(`You skipped ${item.topic_name}.${item.start_at ? " Its study block was removed." : ""}`);
      return invalidate("recommendation", "schedule", "progress");
    },
    onError: (caught) => setError(errorMessage(caught)),
  });

  // "Not now" removes the buttons the student was on, so move focus to what replaced them.
  useEffect(() => {
    if (skipped && !recommendation) skippedMessage.current?.focus();
  }, [skipped, recommendation]);

  if (!recommendation) {
    return (
      <div className="space-y-3 rounded-lg border border-line bg-surface p-4">
        {skipped ? (
          <p ref={skippedMessage} tabIndex={-1} role="status">
            {skipped}
          </p>
        ) : (
          <p className="text-ink-soft">No activity picked yet.</p>
        )}
        <FormError message={error} />
        <Button loading={getNext.isPending} onClick={() => { setError(null); setSkipped(null); getNext.mutate(); }}>
          Get my next activity
        </Button>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <div className="px-4 py-3 text-white" style={{ backgroundColor: colorOf({ topicId: recommendation.topic_id }) ?? "#3b4252" }}>
        <p className="text-xl font-semibold leading-snug">{recommendation.topic_name}</p>
        <p className="text-sm">{recommendation.subject_name}</p>
      </div>
      <div className="space-y-3 p-4">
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
          <Button variant="secondary" loading={skip.isPending} onClick={() => { setError(null); skip.mutate(recommendation); }}>
            Not now
          </Button>
        </div>
      </div>
    </div>
  );
}

const rowLink = "inline-flex min-h-11 items-center hover:underline";

function TopicRows({ topics, showMastery }: { topics: Topic[]; showMastery: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {topics.map((topic) => {
        const action = topicAction(topic);
        return (
          <li key={topic.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-1 sm:grid-cols-[minmax(0,1fr)_14rem_6rem]">
            <div className="min-w-0">
              <Link to={`/learn/topics/${topic.id}`} className={`${rowLink} gap-3 font-medium`}>
                <span aria-hidden className="subject-fill h-3 w-3 shrink-0 rounded-sm" style={subjectVar(subjectColor(topic.subject_id))} />
                {topic.name}
              </Link>
              <p className="truncate text-sm text-ink-soft">{topic.subject_name}</p>
            </div>
            <div className="col-start-1 row-start-2 sm:col-start-2 sm:row-start-1">
              {showMastery && <Mastery value={topic.mastery} label={`${topic.name} mastery`} color={subjectColor(topic.subject_id)} />}
            </div>
            <Link to={action.to} className={`${rowLink} col-start-2 row-start-1 justify-self-end text-sm font-medium text-accent sm:col-start-3`}>
              {action.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

const panelLink = `${rowLink} text-sm text-accent`;

function Topics({ subjects }: { subjects: SubjectDetail[] }) {
  const { weakest, unquizzed } = splitTopics(subjects);
  const more = unquizzed.length - 3;
  return (
    <>
      <Panel
        id="weak-heading"
        title="Weakest topics"
        flush
        action={
          <Link to="/progress" className={panelLink}>
            All progress
          </Link>
        }
      >
        {weakest.length > 0 ? (
          <TopicRows topics={weakest.slice(0, 5)} showMastery />
        ) : (
          <p className="py-3 text-ink-soft">{unquizzed.length > 0 ? "No quiz results to rank yet." : "No weak topics."}</p>
        )}
      </Panel>
      {unquizzed.length > 0 && (
        <Panel id="unquizzed-heading" title="Not quizzed yet" flush>
          <TopicRows topics={unquizzed.slice(0, 3)} showMastery={false} />
          {more > 0 && (
            <Link to="/study" className={`${panelLink} border-t border-line`}>
              {more} more on Study
            </Link>
          )}
        </Panel>
      )}
    </>
  );
}

function SubjectRows({ subjects }: { subjects: SubjectDetail[] }) {
  return (
    <Panel
      id="subjects-heading"
      title="Your subjects"
      flush
      action={
        <Link to="/study" className={panelLink}>
          Open Study
        </Link>
      }
    >
      <ul className="divide-y divide-line">
        {subjects.map((subject) => (
          <li key={subject.id} className="grid items-center gap-x-4 py-1 pb-2 sm:grid-cols-[minmax(0,1fr)_9rem_14rem] sm:pb-1">
            <Link to={`/learn/subjects/${subject.id}`} className={`${rowLink} gap-3 font-medium`}>
              <span aria-hidden className="subject-fill h-3 w-3 shrink-0 rounded-sm" style={subjectVar(subjectColor(subject.id))} />
              {subject.name}
            </Link>
            {subject.topics.length === 0 ? (
              <p className="text-sm text-ink-soft">No topics yet</p>
            ) : (
              <>
                <p className="num text-sm text-ink-soft">
                  {subject.topics.filter((topic) => topic.diagnostic_done).length} of {subject.topics.length} quizzed
                </p>
                <Mastery
                  value={averageMastery(subject)}
                  label={`${subject.name} average mastery of quizzed topics`}
                  color={subjectColor(subject.id)}
                />
              </>
            )}
          </li>
        ))}
      </ul>
    </Panel>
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

  const todayItems = schedule.data ? buildAgenda(schedule.data, from, 1)[0].items : null;

  return (
    <div>
      <PageBand compact>
        <h1 className="font-display text-2xl lg:text-4xl">{formatDay(now, "long")}</h1>
        <p className="num mt-1 min-h-6 text-ink-soft">{todayItems && summarizeDay(todayItems)}</p>
      </PageBand>

      <Surface>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-start">
          <section aria-labelledby="next-heading" className="lg:col-start-2 lg:row-start-1">
            <h2 id="next-heading" className="mb-3 text-lg">
              Study next
            </h2>
            <QueryBoundary query={overview}>
              {(subjects) =>
                subjects.length === 0 ? (
                  <div className="space-y-3 rounded-lg border border-line bg-surface p-4">
                    <p className="text-ink-soft">You are not enrolled in any subject.</p>
                    <LinkButton to="/learn">Choose subjects</LinkButton>
                  </div>
                ) : (
                  <QueryBoundary query={current}>{(recommendation) => <StudyNext recommendation={recommendation} />}</QueryBoundary>
                )
              }
            </QueryBoundary>
          </section>

          <Panel
            id="schedule-heading"
            title="Schedule"
            className="lg:col-start-1 lg:row-start-1"
            action={
              <Link to="/plan" className={panelLink}>
                Edit classes and training
              </Link>
            }
          >
            <QueryBoundary query={schedule}>{(data) => <Timeline days={buildAgenda(data, from, 2)} />}</QueryBoundary>
          </Panel>
        </div>

        <QueryBoundary query={overview}>
          {(subjects) =>
            subjects.length > 0 && (
              <div className="mt-6 space-y-6">
                <Topics subjects={subjects} />
                <SubjectRows subjects={subjects} />
              </div>
            )
          }
        </QueryBoundary>
      </Surface>
    </div>
  );
}

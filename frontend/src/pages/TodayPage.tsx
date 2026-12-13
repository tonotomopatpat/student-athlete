import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { averageMastery, subjectColor } from "../lib/subjects";
import { topicAction } from "../components/CourseLayout";
import { DeadlineIcon, MegaphoneIcon, ReviewIcon } from "../components/Icons";
import { DayList, dayTitle } from "../components/PlanMonth";
import { useSubjectColor } from "../components/useSubjectColor";
import {
  ACTIVITY_LABEL,
  Button,
  FormError,
  LinkButton,
  Mastery,
  PageHeader,
  Pill,
  QueryBoundary,
  Row,
  Tile,
  TopicRow,
  buttonClass,
  errorMessage,
  subjectVar,
  useInvalidate,
} from "../components/ui";
import { buildAgenda, type AgendaItem } from "../lib/agenda";
import { freshest, type Announcement } from "../lib/announcements";
import { post, request, type Recommendation, type Requirement, type Schedule, type SubjectDetail, type Topic } from "../lib/api";
import type { FlashcardSetSummary } from "../lib/flashcards";
import { splitTopics } from "../lib/topics";
import { addDays, formatDateTime, formatDay, formatTime, relativeDay, startOfDay, toNaiveIso } from "../lib/time";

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
      <div className="space-y-3">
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

  const color = colorOf({ topicId: recommendation.topic_id });
  return (
    <div className="space-y-4">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-xl font-bold leading-snug [font-stretch:100%]">
          <span aria-hidden className="subject-fill h-3 w-3 shrink-0 rounded-sm" style={subjectVar(color ?? "#3b4252")} />
          <span className="min-w-0">{recommendation.topic_name}</span>
        </p>
        <p className="text-sm text-ink-soft">{recommendation.subject_name}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Pill>{ACTIVITY_LABEL[recommendation.activity_type]}</Pill>
        <Pill>{recommendation.duration_minutes} min</Pill>
        <Pill soft>
          <span role="status">{recommendation.start_at ? formatDateTime(recommendation.start_at) : "No free slot yet"}</span>
        </Pill>
      </div>
      <p className="text-sm">
        <span className="font-semibold">Why: </span>
        {recommendation.reason}
      </p>
      <FormError message={error} />
      <div className="flex flex-wrap gap-2">
        <LinkButton to={`/activity/${recommendation.id}`}>{recommendation.status === "started" ? "Continue" : "Start"}</LinkButton>
        <Button variant="secondary" loading={skip.isPending} onClick={() => { setError(null); skip.mutate(recommendation); }}>
          Not now
        </Button>
      </div>
    </div>
  );
}

const smallButton = buttonClass("secondary", "px-3 text-sm");

function TopicRows({ topics, showMastery }: { topics: Topic[]; showMastery: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {topics.map((topic) => {
        const action = topicAction(topic);
        return (
          <li key={topic.id}>
            <TopicRow
              lead={<span aria-hidden className="subject-fill h-3 w-3 shrink-0 rounded-sm" style={subjectVar(subjectColor(topic.subject_id))} />}
              title={topic.name}
              to={`/learn/topics/${topic.id}`}
              sub={topic.subject_name}
              mastery={showMastery && <Mastery value={topic.mastery} label={`${topic.name} mastery`} color={subjectColor(topic.subject_id)} />}
              action={
                <Link to={action.to} className={smallButton}>
                  {action.label}
                </Link>
              }
            />
          </li>
        );
      })}
    </ul>
  );
}

const tileLink = "inline-flex min-h-11 items-center text-sm font-medium text-accent hover:underline";

function Topics({ subjects }: { subjects: SubjectDetail[] }) {
  const { weakest, unquizzed } = splitTopics(subjects);
  const more = unquizzed.length - 3;
  return (
    <>
      <Tile
        id="weak-heading"
        title="Weakest topics"
        action={
          <Link to="/progress" className={tileLink}>
            All progress
          </Link>
        }
      >
        {weakest.length > 0 ? (
          <TopicRows topics={weakest.slice(0, 5)} showMastery />
        ) : (
          <p className="text-ink-soft">{unquizzed.length > 0 ? "No quiz results to rank yet." : "No weak topics."}</p>
        )}
      </Tile>
      {unquizzed.length > 0 && (
        <Tile
          id="unquizzed-heading"
          title="Not quizzed yet"
          action={
            more > 0 && (
              <Link to="/study" className={tileLink}>
                {more} more on Study
              </Link>
            )
          }
        >
          <TopicRows topics={unquizzed.slice(0, 3)} showMastery={false} />
        </Tile>
      )}
    </>
  );
}

function SubjectRows({ subjects }: { subjects: SubjectDetail[] }) {
  return (
    <Tile
      id="subjects-heading"
      title="Your subjects"
      action={
        <Link to="/study" className={tileLink}>
          Open Study
        </Link>
      }
    >
      <ul className="divide-y divide-line">
        {subjects.map((subject) => {
          const quizzed = subject.topics.filter((topic) => topic.diagnostic_done).length;
          return (
            <li key={subject.id}>
              <TopicRow
                lead={<span aria-hidden className="subject-fill h-3 w-3 shrink-0 rounded-sm" style={subjectVar(subjectColor(subject.id))} />}
                title={subject.name}
                to={`/learn/subjects/${subject.id}`}
                sub={subject.topics.length === 0 ? "No topics yet" : `${quizzed} of ${subject.topics.length} quizzed`}
                mastery={
                  subject.topics.length > 0 && (
                    <Mastery
                      value={averageMastery(subject)}
                      label={`${subject.name} average mastery of quizzed topics`}
                      color={subjectColor(subject.id)}
                    />
                  )
                }
              />
            </li>
          );
        })}
      </ul>
    </Tile>
  );
}

/** The newest team announcement from the last 7 days; nothing when there is none. */
function LatestNews() {
  const list = useQuery({ queryKey: ["announcements"], queryFn: () => request<Announcement[]>("/announcements") });
  const item = list.data ? freshest(list.data) : undefined;
  if (!item) return null;
  return (
    <section aria-label="Latest announcement" className="mb-6">
      <Row
        to="/news"
        icon={<MegaphoneIcon className="h-6 w-6 text-accent" weight="fill" />}
        title={<span className="min-w-0 truncate">{item.title}</span>}
        sub={item.body || "From the app team"}
        pills={
          <>
            <Pill soft>{formatDay(item.created_at, "short")}</Pill>
            <Pill>All news</Pill>
          </>
        }
      />
    </section>
  );
}

/** Deadlines in the next 7 days and flashcards due, in one place (feature 15). */
function Due({ requirements, sets, now }: { requirements: Requirement[]; sets: FlashcardSetSummary[]; now: Date }) {
  const deadlines = requirements.filter((item) => !item.done && item.due_at >= toNaiveIso(now));
  const due = sets.filter((set) => set.due_count > 0);
  return (
    <Tile id="due-heading" title="Due">
      {deadlines.length === 0 && due.length === 0 ? (
        <p className="text-ink-soft">Nothing due in the next 7 days.</p>
      ) : (
        <ul className="divide-y divide-line">
          {deadlines.map((item) => (
            <li key={`deadline-${item.id}`}>
              <Row
                flat
                to="/plan"
                icon={<DeadlineIcon className="h-6 w-6 text-deadline-ink" />}
                title={<span className="min-w-0 truncate">{item.title}</span>}
                sub={`Deadline · ${relativeDay(item.due_at, now)}, ${formatTime(item.due_at)}`}
              />
            </li>
          ))}
          {due.map((set) => (
            <li key={`set-${set.id}`}>
              <Row
                flat
                to={`/flashcards/${set.id}`}
                icon={<ReviewIcon />}
                title={<span className="min-w-0 truncate">{set.title}</span>}
                sub={`${plural(set.due_count, "card")} to review${set.subject_name ? ` · ${set.subject_name}` : ""}`}
              />
            </li>
          ))}
        </ul>
      )}
    </Tile>
  );
}

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

/** Pills under the date: what today holds, by kind. */
function DayPills({ items, cardsDue }: { items: AgendaItem[]; cardsDue: number }) {
  const commitments = items.filter((item) => item.kind === "commitment");
  const count = (kind: string) => commitments.filter((item) => item.commitmentKind === kind).length;
  const next = items.find((item) => item.kind !== "due" && item.start >= toNaiveIso(new Date()));
  const parts = [
    count("class") ? `${count("class")} class${count("class") === 1 ? "" : "es"}` : "",
    count("training") ? `${count("training")} training` : "",
    count("competition") ? plural(count("competition"), "game") : "",
    count("exam") ? plural(count("exam"), "exam") : "",
    items.some((item) => item.kind === "session") ? plural(items.filter((item) => item.kind === "session").length, "study block") : "",
    items.some((item) => item.kind === "due") ? plural(items.filter((item) => item.kind === "due").length, "deadline") : "",
    cardsDue ? `${plural(cardsDue, "card")} to review` : "",
  ].filter(Boolean);
  return (
    <div className="flex min-h-7 flex-wrap gap-2">
      {parts.length === 0 ? <Pill soft>Nothing scheduled</Pill> : parts.map((part) => <Pill key={part}>{part}</Pill>)}
      {next && <Pill soft>Next at {formatTime(next.start)}</Pill>}
    </div>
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
    // 8 days: today and tomorrow for the lists, the week ahead for deadlines.
    queryFn: () => request<Schedule>(`/schedule?start=${toNaiveIso(from)}&end=${toNaiveIso(addDays(from, 8))}`),
  });
  const sets = useQuery({ queryKey: ["flashcards"], queryFn: () => request<FlashcardSetSummary[]>("/flashcard-sets") });
  const cardsDue = (sets.data ?? []).reduce((sum, set) => sum + set.due_count, 0);

  const agenda = schedule.data ? buildAgenda(schedule.data, from, 2) : null;

  return (
    <div>
      <PageHeader
        title={dayTitle(now)}
        below={agenda && <DayPills items={agenda[0].items} cardsDue={cardsDue} />}
        action={
          <LinkButton to="/plan" variant="secondary">
            Open Plan
          </LinkButton>
        }
      />

      <LatestNews />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-start">
        <div className="min-w-0 space-y-6 lg:col-start-2 lg:row-start-1">
          <Tile id="next-heading" title="Study next" outlined>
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
          </Tile>
          {schedule.data && sets.data && <Due requirements={schedule.data.requirements} sets={sets.data} now={now} />}
        </div>

        <div className="min-w-0 space-y-8 lg:col-start-1 lg:row-start-1">
          <QueryBoundary query={schedule}>
            {(data) => {
              const [today, tomorrow] = buildAgenda(data, from, 2);
              return (
                <>
                  <DayList
                    title="Schedule"
                    headingId="today-heading"
                    items={today.items.filter((item) => item.kind !== "due")}
                    empty="Nothing scheduled today. Add your classes and training in Plan."
                  />
                  <DayList
                    title="Tomorrow"
                    headingId="tomorrow-heading"
                    items={tomorrow.items.filter((item) => item.kind !== "due")}
                    empty="Nothing scheduled tomorrow."
                  />
                </>
              );
            }}
          </QueryBoundary>
        </div>
      </div>

      <QueryBoundary query={overview}>
        {(subjects) =>
          subjects.length > 0 && (
            <div className="mt-8 space-y-6">
              <Topics subjects={subjects} />
              <SubjectRows subjects={subjects} />
            </div>
          )
        }
      </QueryBoundary>
    </div>
  );
}

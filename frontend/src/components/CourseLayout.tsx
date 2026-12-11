import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import type { SubjectDetail, Topic } from "../lib/api";
import { shortCode, subjectColor } from "../lib/subjects";
import { subjectVar } from "./ui";

export function topicAction(topic: Topic): { to: string; label: string } {
  if (!topic.ready) return { to: `/learn/topics/${topic.id}`, label: "Add questions" };
  if (!topic.diagnostic_done) return { to: `/assessment/${topic.id}/diagnostic`, label: "Take quiz" };
  return { to: `/assessment/${topic.id}/practice`, label: "Practice" };
}

type TopicState = "mastered" | "started" | "new";

function topicState(topic: Topic): TopicState {
  if (topic.mastered) return "mastered";
  if (topic.diagnostic_done) return "started";
  return "new";
}

const STATE_LABEL: Record<TopicState, string> = {
  mastered: "Mastered",
  started: "In progress",
  new: "Not started",
};

function StateMark({ state, color }: { state: TopicState; color: string }) {
  switch (state) {
    case "mastered":
      return (
        <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-ok" role="img" aria-label={STATE_LABEL[state]}>
          <circle cx="8" cy="8" r="8" fill="currentColor" />
          <path d="m4.5 8.2 2.3 2.3 4.7-4.9" fill="none" stroke="var(--color-surface)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "started":
      return (
        <svg viewBox="0 0 16 16" className="subject-ink h-4 w-4 shrink-0" style={subjectVar(color)} role="img" aria-label={STATE_LABEL[state]}>
          <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 1a7 7 0 0 1 0 14z" fill="currentColor" />
        </svg>
      );
    case "new":
      return (
        <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-ink-soft" role="img" aria-label={STATE_LABEL[state]}>
          <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    default: {
      const unreachable: never = state;
      return unreachable;
    }
  }
}

function CourseMenu({ subject, activeTopicId }: { subject: SubjectDetail; activeTopicId?: number }) {
  const color = subjectColor(subject.id);
  // The current page is tinted with the course color (hex plus alpha).
  const tint = (active: boolean) => (active ? { backgroundColor: `${color}1f` } : undefined);
  const item = (active: boolean) =>
    `flex items-start gap-2 rounded-lg px-3 py-2 text-sm ${
      active ? "font-bold text-ink outline-2 -outline-offset-2 outline-accent" : "text-ink-soft hover:bg-muted hover:text-ink"
    }`;
  return (
    <nav aria-label="Course" className="space-y-1 rounded-xl bg-surface p-2">
      <NavLink
        to={`/learn/subjects/${subject.id}`}
        end
        className={({ isActive }) => item(isActive && activeTopicId === undefined)}
        style={({ isActive }) => tint(isActive && activeTopicId === undefined)}
      >
        Overview
      </NavLink>
      <p className="px-3 pt-3 text-xs font-medium text-ink-soft">Topics</p>
      <ol className="space-y-1">
        {subject.topics.map((topic, index) => (
          <li key={topic.id}>
            <Link
              to={`/learn/topics/${topic.id}`}
              aria-current={topic.id === activeTopicId ? "page" : undefined}
              className={item(topic.id === activeTopicId)}
              style={tint(topic.id === activeTopicId)}
            >
              <StateMark state={topicState(topic)} color={color} />
              <span>
                <span className="num">{index + 1}.</span> {topic.name}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function CoursePage({
  subject,
  activeTopicId,
  title,
  actions,
  children,
}: {
  subject: SubjectDetail;
  activeTopicId?: number;
  title?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const mastered = subject.topics.filter((topic) => topic.mastered).length;
  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
        <Link to="/learn" className="hover:text-ink hover:underline">
          Subjects
        </Link>
        {title && (
          <>
            <span aria-hidden> / </span>
            <Link to={`/learn/subjects/${subject.id}`} className="hover:text-ink hover:underline">
              {subject.name}
            </Link>
          </>
        )}
      </nav>

      <header
        className="flex flex-wrap items-end justify-between gap-4 rounded-xl px-4 py-3 text-white md:px-6 md:py-5"
        style={{ backgroundColor: subjectColor(subject.id) }}
      >
        {/* Code joins the count line instead of sitting above the name (feature 15). */}
        <div className="min-w-0">
          <p className="text-lg font-extrabold leading-tight [font-stretch:100%] md:text-2xl">{subject.name}</p>
          <p className="num mt-1 text-sm text-white/80">
            {shortCode(subject)} · {mastered} of {subject.topics.length} topics mastered
          </p>
        </div>
        {actions}
      </header>

      <div className="grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <details className="rounded-xl bg-surface lg:hidden">
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium">Topics</summary>
          <div className="p-2 pt-0">
            <CourseMenu subject={subject} activeTopicId={activeTopicId} />
          </div>
        </details>
        <aside className="hidden lg:block">
          <div className="sticky top-20">
            <CourseMenu subject={subject} activeTopicId={activeTopicId} />
          </div>
        </aside>
        <div className="min-w-0 space-y-8">
          {title && <h1 className="text-2xl font-extrabold [font-stretch:100%] md:text-3xl">{title}</h1>}
          {children}
        </div>
      </div>
    </div>
  );
}

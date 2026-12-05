import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Subject, SubjectDetail } from "../lib/api";
import { Mastery } from "./ui";

// Fixed set of course colors, picked by subject id so a subject keeps its color.
const COURSE_COLORS = ["#1e3a5f", "#0f5e57", "#8a4b0f", "#6b2142", "#3f5a1e", "#24497a", "#5b3a7a", "#3b4252"];

export function subjectColor(id: number): string {
  return COURSE_COLORS[id % COURSE_COLORS.length];
}

export function shortCode(subject: Subject): string {
  if (subject.code) return subject.code;
  const words = subject.name
    .replace(/\(.*?\)/g, "")
    .split(/\s+/)
    .filter((w) => /^\p{L}/u.test(w) && !/^(a|an|and|the|of|in|to|for)$/i.test(w));
  const initials = words.slice(0, 3).map((w) => w[0]).join("");
  return (initials.length > 1 ? initials : subject.name.slice(0, 3)).toUpperCase();
}

export function averageMastery(subject: SubjectDetail): number | null {
  const assessed = subject.topics.filter((topic) => topic.diagnostic_done && topic.mastery !== null);
  if (assessed.length === 0) return null;
  return assessed.reduce((sum, topic) => sum + (topic.mastery ?? 0), 0) / assessed.length;
}

export function CourseCard({
  subject,
  detail,
  action,
  heading: Heading = "h2",
}: {
  subject: Subject;
  detail?: SubjectDetail;
  action?: ReactNode;
  heading?: "h2" | "h3";
}) {
  const mastered = detail ? detail.topics.filter((topic) => topic.mastered).length : null;
  return (
    <li className="flex flex-col overflow-hidden rounded-md border border-line bg-surface">
      <Link
        to={`/learn/subjects/${subject.id}`}
        aria-hidden
        tabIndex={-1}
        className="flex h-24 items-end px-4 pb-3 text-lg font-semibold text-white"
        style={{ backgroundColor: subjectColor(subject.id) }}
      >
        {shortCode(subject)}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <Heading id={`subject-${subject.id}`} className="text-lg leading-snug">
          <Link to={`/learn/subjects/${subject.id}`} className="hover:underline">
            {subject.name}
          </Link>
        </Heading>
        <p className="num text-sm text-ink-soft">
          {subject.topic_count} {subject.topic_count === 1 ? "topic" : "topics"}
          {mastered !== null && ` · ${mastered} mastered`}
          {!subject.is_builtin && " · Your subject"}
        </p>
        {detail && detail.topics.length > 0 ? (
          <div className="mt-auto space-y-1 pt-2">
            <p className="num text-sm text-ink-soft">
              Mastery · {detail.topics.filter((topic) => topic.diagnostic_done).length} of {detail.topics.length} topics quizzed
            </p>
            <Mastery
              value={averageMastery(detail)}
              label={`${subject.name} average mastery of quizzed topics`}
              color={subjectColor(subject.id)}
            />
          </div>
        ) : (
          subject.description && <p className="line-clamp-2 text-sm text-ink-soft">{subject.description}</p>
        )}
      </div>
      {action && <div className="border-t border-line px-4 py-3">{action}</div>}
    </li>
  );
}

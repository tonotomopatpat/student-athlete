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
  const words = subject.name.replace(/\(.*?\)/g, "").split(/\s+/).filter((w) => /^[A-Z]/.test(w));
  return words.slice(0, 3).map((w) => w[0]).join("") || subject.name.slice(0, 3).toUpperCase();
}

export function averageMastery(subject: SubjectDetail): number | null {
  const assessed = subject.topics.filter((topic) => topic.diagnostic_done && topic.mastery !== null);
  if (assessed.length === 0) return null;
  return assessed.reduce((sum, topic) => sum + (topic.mastery ?? 0), 0) / assessed.length;
}

export function CourseCard({ subject, detail, action }: { subject: Subject; detail?: SubjectDetail; action?: ReactNode }) {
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
        <Link to={`/learn/subjects/${subject.id}`} className="text-lg font-semibold leading-snug hover:underline">
          {subject.name}
        </Link>
        <p className="num text-sm text-ink-soft">
          {subject.topic_count} {subject.topic_count === 1 ? "topic" : "topics"}
          {mastered !== null && ` · ${mastered} mastered`}
        </p>
        {detail ? (
          <div className="mt-auto pt-2">
            <Mastery value={averageMastery(detail)} label={`${subject.name} average mastery`} />
          </div>
        ) : (
          subject.description && <p className="line-clamp-2 text-sm text-ink-soft">{subject.description}</p>
        )}
      </div>
      {action && <div className="border-t border-line px-4 py-3">{action}</div>}
    </li>
  );
}

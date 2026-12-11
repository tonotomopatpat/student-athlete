import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Subject, SubjectDetail } from "../lib/api";
import { averageMastery, shortCode, subjectColor } from "../lib/subjects";
import { Mastery, Pill } from "./ui";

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
    <li className="flex flex-col overflow-hidden rounded-xl bg-surface">
      <Link
        to={`/learn/subjects/${subject.id}`}
        aria-hidden
        tabIndex={-1}
        className="flex h-12 items-end px-4 pb-2 text-base font-bold text-white md:h-20 md:pb-3 md:text-lg"
        style={{ backgroundColor: subjectColor(subject.id) }}
      >
        {shortCode(subject)}
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <Heading id={`subject-${subject.id}`} className="text-lg font-bold leading-snug [font-stretch:100%]">
          <Link to={`/learn/subjects/${subject.id}`} className="hover:underline">
            {subject.name}
          </Link>
        </Heading>
        <p className="flex flex-wrap gap-2">
          <Pill>
            {subject.topic_count} {subject.topic_count === 1 ? "topic" : "topics"}
          </Pill>
          {mastered !== null && <Pill>{mastered} mastered</Pill>}
          {!subject.is_builtin && <Pill soft>Your subject</Pill>}
        </p>
        {detail && detail.topics.length > 0 ? (
          <div className="mt-auto space-y-1 pt-2">
            <p className="num text-sm text-ink-soft">
              {detail.topics.filter((topic) => topic.diagnostic_done).length} of {detail.topics.length} topics quizzed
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
      {action && <div className="px-4 pb-4">{action}</div>}
    </li>
  );
}

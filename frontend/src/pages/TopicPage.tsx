import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { subjectColor } from "../lib/subjects";
import { CoursePage } from "../components/CourseLayout";
import { ArrowLeftIcon, ArrowRightIcon } from "../components/Icons";
import { TopicMaterials } from "../components/TopicMaterials";
import { TopicQuestions } from "../components/TopicQuestions";
import { LinkButton, Mastery, QueryBoundary } from "../components/ui";
import { request, type SubjectDetail, type Topic } from "../lib/api";

function Action({ topic, enrolled }: { topic: Topic; enrolled: boolean }) {
  if (!enrolled) {
    return (
      <p className="rounded-lg bg-muted px-3 py-2">
        Enroll in <Link className="font-medium text-accent underline underline-offset-2" to={`/learn/subjects/${topic.subject_id}`}>{topic.subject_name}</Link> to take quizzes here.
      </p>
    );
  }
  if (!topic.ready) {
    return (
      <p className="rounded-lg bg-danger-soft text-danger px-3 py-2" role="status">
        Add {5 - topic.question_count} more question{5 - topic.question_count === 1 ? "" : "s"} to unlock quizzes for this topic.
      </p>
    );
  }
  if (!topic.diagnostic_done) {
    return <LinkButton to={`/assessment/${topic.id}/diagnostic`}>Take the starting quiz</LinkButton>;
  }
  return <LinkButton to={`/assessment/${topic.id}/practice`}>Practice this topic</LinkButton>;
}

function PrevNext({ subject, topicId }: { subject: SubjectDetail; topicId: number }) {
  const index = subject.topics.findIndex((topic) => topic.id === topicId);
  const prev = index > 0 ? subject.topics[index - 1] : null;
  const next = index >= 0 && index < subject.topics.length - 1 ? subject.topics[index + 1] : null;
  if (!prev && !next) return null;
  return (
    <nav aria-label="Topic navigation" className="flex flex-wrap justify-between gap-3 text-sm">
      {prev ? (
        <Link to={`/learn/topics/${prev.id}`} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 font-medium hover:bg-muted">
          <ArrowLeftIcon className="h-4 w-4 shrink-0" /> {prev.name}
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link to={`/learn/topics/${next.id}`} className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 font-medium hover:bg-muted">
          {next.name} <ArrowRightIcon className="h-4 w-4 shrink-0" />
        </Link>
      )}
    </nav>
  );
}

export function TopicPage() {
  const { topicId } = useParams();
  const topic = useQuery({ queryKey: ["topic", topicId], queryFn: () => request<Topic>(`/topics/${topicId}`) });
  const subjectId = topic.data?.subject_id;
  const subject = useQuery({
    queryKey: ["subject", String(subjectId)],
    queryFn: () => request<SubjectDetail>(`/subjects/${subjectId}`),
    enabled: subjectId !== undefined,
  });

  return (
    <QueryBoundary query={topic}>
      {(data) => (
        <QueryBoundary query={subject}>
          {(course) => (
            <CoursePage subject={course} activeTopicId={data.id} title={data.name}>
              <div className="max-w-xl space-y-4 rounded-xl bg-surface p-4 outline-2 -outline-offset-2 outline-accent md:p-5">
                <Mastery value={data.mastery} label="Mastery" color={subjectColor(data.subject_id)} />
                {data.mastered && <p className="text-sm text-ok">Mastered (estimate at or above 95%).</p>}
                <Action topic={data} enrolled={course.enrolled} />
              </div>

              <TopicMaterials subjectId={data.subject_id} topicId={data.id} />
              <TopicQuestions topicId={data.id} questionCount={data.question_count} />
              <PrevNext subject={course} topicId={data.id} />
            </CoursePage>
          )}
        </QueryBoundary>
      )}
    </QueryBoundary>
  );
}

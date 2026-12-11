import { useQuery } from "@tanstack/react-query";
import { topicAction } from "../components/CourseLayout";
import { CourseCard } from "../components/CourseCard";
import { LinkButton, PageHeader, QueryBoundary } from "../components/ui";
import { request, type SubjectDetail } from "../lib/api";
import { nextTopic } from "../lib/topics";

function NextStep({ subject }: { subject: SubjectDetail }) {
  const topic = nextTopic(subject);
  if (!topic && subject.topics.length === 0 && !subject.is_builtin) {
    return (
      <LinkButton to={`/learn/subjects/${subject.id}`} variant="secondary" className="w-full">
        Add topics
      </LinkButton>
    );
  }
  if (!topic) {
    return <p className="text-sm text-ink-soft">{subject.topics.length === 0 ? "No topics yet." : "All topics mastered."}</p>;
  }
  const action = topicAction(topic);
  return (
    // Next topic and its button on one line, so the card stays short on phones (feature 15).
    <div className="flex items-center justify-between gap-3">
      <p className="min-w-0 truncate text-sm">
        <span className="text-ink-soft">Next:</span> {topic.name}
      </p>
      <LinkButton to={action.to} variant="secondary" className="shrink-0 px-4">
        {action.label}
      </LinkButton>
    </div>
  );
}

export function StudyPage() {
  const overview = useQuery({ queryKey: ["overview"], queryFn: () => request<SubjectDetail[]>("/overview") });
  return (
    <div className="space-y-8">
      <PageHeader title="Study" />
      <QueryBoundary query={overview}>
        {(subjects) =>
          subjects.length === 0 ? (
            <div className="space-y-3">
              <p className="text-ink-soft">You are not enrolled in any subject.</p>
              <LinkButton to="/learn">Choose subjects</LinkButton>
            </div>
          ) : (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {subjects.map((subject) => (
                <CourseCard key={subject.id} subject={subject} detail={subject} action={<NextStep subject={subject} />} />
              ))}
            </ul>
          )
        }
      </QueryBoundary>
    </div>
  );
}

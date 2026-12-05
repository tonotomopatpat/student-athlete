import { useMutation, useQuery } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CatalogCard, subjectKind } from "../components/CatalogCard";
import { CategoryField } from "../components/CategoryField";
import { averageMastery, shortCode, subjectColor } from "../components/CourseCard";
import { topicAction } from "../components/CourseLayout";
import { EditSubjectDialog } from "../components/EditSubjectDialog";
import { EditTopics } from "../components/EditTopics";
import { BookIcon, ChartIcon, CheckIcon, FileIcon, ListIcon, QuestionIcon, TargetIcon, UserIcon } from "../components/Icons";
import { Surface } from "../components/Layout";
import { onBand, PageBand } from "../components/PageBand";
import { SubjectLessons } from "../components/SubjectLessons";
import {
  Button,
  Dialog,
  FormError,
  LinkButton,
  Mastery,
  QueryBoundary,
  TextInput,
  errorMessage,
  useInvalidate,
  useToast,
} from "../components/ui";
import { del, patch, post, request, type Subject, type SubjectDetail, type Topic } from "../lib/api";
import { nextTopic } from "../lib/topics";

function AddTopic({ subjectId }: { subjectId: number }) {
  const invalidate = useInvalidate();
  const toast = useToast();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const add = useMutation({
    mutationFn: () => post<Topic>(`/subjects/${subjectId}/topics`, { name }),
    onSuccess: async () => {
      setName("");
      toast("Topic added");
      await invalidate("subject", "overview", "subjects");
    },
    onError: (caught) => setError(errorMessage(caught)),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    add.mutate();
  };
  return (
    <form onSubmit={submit} className="mt-4 max-w-md space-y-3">
      <TextInput label="Add a topic" value={name} onChange={(e) => setName(e.target.value)} required maxLength={160} />
      <FormError message={error} />
      <Button type="submit" loading={add.isPending}>
        Add topic
      </Button>
    </form>
  );
}

function Fact({
  icon: FactIcon,
  label,
  wide = false,
  children,
}: {
  icon: (props: { className?: string }) => ReactNode;
  label: string;
  /** Puts the value under the label when it needs the whole panel. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`grid gap-x-3 gap-y-2 px-5 py-3 text-sm ${wide ? "" : "grid-cols-[9rem_minmax(0,1fr)]"}`}>
      <dt className="flex items-start gap-2 font-medium">
        <FactIcon className="h-4 w-4 shrink-0 translate-y-0.5" />
        {label}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

function OwnCategory({ subject }: { subject: SubjectDetail }) {
  const invalidate = useInvalidate();
  const toast = useToast();
  const [category, setCategory] = useState(subject.category);
  const save = useMutation({
    mutationFn: () => patch<SubjectDetail>(`/subjects/${subject.id}`, { category }),
    onSuccess: (updated) => {
      setCategory(updated.category);
      toast("Category saved");
      return invalidate("subject", "subjects", "overview", "categories");
    },
    onError: (caught) => toast(errorMessage(caught), "error"),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };
  return (
    <form onSubmit={submit} className="space-y-2">
      <CategoryField label="Category of this subject" value={category} onChange={setCategory} />
      <Button type="submit" variant="secondary" loading={save.isPending} disabled={category.trim() === subject.category}>
        Save category
      </Button>
    </form>
  );
}

/** The panel beside the title: the subject's color and code, then what is true about it. */
function SubjectFacts({ subject }: { subject: SubjectDetail }) {
  const notes = subject.topics.reduce((sum, topic) => sum + topic.material_count, 0);
  const quizzed = subject.topics.filter((topic) => topic.diagnostic_done).length;
  return (
    <div className="border border-line bg-surface">
      <div
        className="flex h-24 items-end px-5 pb-4 font-serif text-4xl font-semibold text-white lg:h-48"
        style={{ backgroundColor: subjectColor(subject.id) }}
      >
        <span className="truncate">{shortCode(subject)}</span>
      </div>
      <dl className="divide-y divide-line">
        <Fact icon={BookIcon} label="Category" wide={!subject.is_builtin}>
          {subject.is_builtin ? subject.category || "No category" : <OwnCategory subject={subject} />}
        </Fact>
        <Fact icon={UserIcon} label="Kind">
          {subjectKind(subject)}
        </Fact>
        <Fact icon={FileIcon} label="Notes">
          <span className="num">{notes}</span>
        </Fact>
        <Fact icon={TargetIcon} label="Mastery goal">
          95% in each topic
        </Fact>
        {subject.enrolled && subject.topics.length > 0 && (
          <Fact icon={ChartIcon} label="Your mastery" wide>
            <Mastery value={averageMastery(subject)} label="Average mastery of quizzed topics" color={subjectColor(subject.id)} />
            <span className="num text-ink-soft">
              {quizzed} of {subject.topics.length} topics quizzed
            </span>
          </Fact>
        )}
      </dl>
    </div>
  );
}

function QuickFacts({ subject }: { subject: SubjectDetail }) {
  const questions = subject.topics.reduce((sum, topic) => sum + topic.question_count, 0);
  const facts = [
    { icon: ListIcon, text: `${subject.topics.length} ${subject.topics.length === 1 ? "topic" : "topics"}` },
    { icon: QuestionIcon, text: `${questions} ${questions === 1 ? "question" : "questions"}` },
    { icon: CheckIcon, text: subject.enrolled ? "Enrolled" : "Open to enroll" },
  ];
  return (
    <ul className="flex flex-wrap gap-x-10 gap-y-2 border-b border-line pb-4 text-sm">
      {facts.map(({ icon: FactIcon, text }) => (
        <li key={text} className="num flex items-center gap-2">
          <FactIcon className="h-4 w-4 shrink-0 text-ink-soft" />
          {text}
        </li>
      ))}
    </ul>
  );
}

/** A plain list before enrolling; once enrolled, each topic shows mastery and its next step. */
function Topics({ subject }: { subject: SubjectDetail }) {
  if (subject.topics.length === 0) return <p className="text-ink-soft">No topics yet.</p>;
  if (!subject.enrolled) {
    return (
      <ul className="list-disc space-y-2 pl-5">
        {subject.topics.map((topic) => (
          <li key={topic.id}>
            <Link to={`/learn/topics/${topic.id}`} className="hover:underline">
              {topic.name}
            </Link>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ol className="divide-y divide-line border-y border-line">
      {subject.topics.map((topic, index) => {
        const action = topicAction(topic);
        return (
          <li
            key={topic.id}
            className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-3 py-2 sm:grid-cols-[1.5rem_minmax(0,1fr)_14rem_7rem_7rem]"
          >
            <span aria-hidden className="num text-sm text-ink-soft">
              {index + 1}
            </span>
            <Link to={`/learn/topics/${topic.id}`} className="inline-flex min-h-11 items-center font-medium hover:underline">
              {topic.name}
            </Link>
            <div className="col-span-2 col-start-2 row-start-2 sm:col-span-1 sm:col-start-3 sm:row-start-1">
              <Mastery value={topic.diagnostic_done ? topic.mastery : null} label={`${topic.name} mastery`} color={subjectColor(subject.id)} />
            </div>
            <span className="num hidden text-right text-sm text-ink-soft sm:block">
              {topic.question_count} {topic.question_count === 1 ? "question" : "questions"}
            </span>
            <Link
              to={action.to}
              className="col-start-3 row-start-1 inline-flex min-h-11 items-center justify-self-end text-sm font-medium text-accent hover:underline sm:col-start-5"
            >
              {action.label}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

function OtherSubjects({ currentId }: { currentId: number }) {
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: () => request<Subject[]>("/subjects") });
  const others = (subjects.data ?? []).filter((subject) => subject.id !== currentId).slice(0, 3);
  if (others.length === 0) return null;
  return (
    <Surface className="mt-12">
      <section aria-labelledby="others-heading">
        <h2 id="others-heading" className="mb-5 font-serif text-2xl">
          Other subjects
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {others.map((subject) => (
            <CatalogCard key={subject.id} subject={subject} heading="h3" />
          ))}
        </ul>
      </section>
    </Surface>
  );
}

export function SubjectPage() {
  const { subjectId } = useParams();
  const navigate = useNavigate();
  const invalidate = useInvalidate();
  const toast = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editingTopics, setEditingTopics] = useState(false);
  const subject = useQuery({
    queryKey: ["subject", subjectId],
    queryFn: () => request<SubjectDetail>(`/subjects/${subjectId}`),
  });
  const refresh = () => invalidate("subject", "subjects", "overview", "recommendation");
  const toggleEnroll = useMutation({
    mutationFn: (enrolled: boolean) => (enrolled ? del(`/subjects/${subjectId}/enroll`) : post(`/subjects/${subjectId}/enroll`)),
    onSuccess: refresh,
    onError: (caught) => toast(errorMessage(caught), "error"),
  });
  const remove = useMutation({
    mutationFn: () => del(`/subjects/${subjectId}`),
    onSuccess: async () => {
      await refresh();
      toast("Subject deleted");
      navigate("/learn", { replace: true });
    },
    onError: (caught) => {
      setConfirmDelete(false);
      toast(errorMessage(caught), "error");
    },
  });

  return (
    <QueryBoundary query={subject}>
      {(data) => {
        const own = !data.is_builtin;
        const next = data.enrolled ? nextTopic(data) : undefined;
        return (
          <div>
            <PageBand>
              <div className="lg:mr-[27rem]">
                <nav aria-label="Breadcrumb" className="text-sm text-white/80">
                  <Link to="/learn" className="inline-flex min-h-11 items-center hover:underline">
                    Subjects
                  </Link>
                </nav>
                <h1 className="font-serif text-3xl leading-tight lg:text-5xl">{data.name}</h1>
                {data.description && <p className="mt-4 max-w-prose text-white/90 lg:text-lg">{data.description}</p>}
                <div className="mt-6 flex flex-wrap gap-3">
                  {next && <LinkButton to={topicAction(next).to}>Continue studying</LinkButton>}
                  {!own && (
                    // One button for both states, so keyboard focus stays put after enrolling.
                    <Button
                      variant={data.enrolled ? "secondary" : "primary"}
                      className={data.enrolled ? onBand : ""}
                      loading={toggleEnroll.isPending}
                      onClick={() => toggleEnroll.mutate(data.enrolled)}
                    >
                      {data.enrolled ? "Leave" : "Enroll"}
                    </Button>
                  )}
                  {own && (
                    <>
                      <Button variant="secondary" className={onBand} onClick={() => setEditing(true)}>
                        Edit
                      </Button>
                      <Button variant="secondary" className={onBand} onClick={() => setConfirmDelete(true)}>
                        Delete
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </PageBand>

            <div className="grid items-start gap-x-12 gap-y-8 pt-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:pt-0">
              <aside aria-label="About this subject" className="relative lg:col-start-2 lg:row-start-1 lg:-mt-52">
                <SubjectFacts subject={data} />
              </aside>
              <div className="min-w-0 space-y-10 lg:col-start-1 lg:row-start-1 lg:pt-6">
                <QuickFacts subject={data} />
                <section aria-labelledby="topics-heading">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 id="topics-heading" className="font-serif text-2xl">
                      What you'll learn
                    </h2>
                    {own && data.topics.length > 0 && (
                      <Button variant="secondary" onClick={() => setEditingTopics(!editingTopics)}>
                        {editingTopics ? "Done" : "Edit topics"}
                      </Button>
                    )}
                  </div>
                  {own && editingTopics ? <EditTopics subject={data} /> : <Topics subject={data} />}
                  {own && <AddTopic subjectId={data.id} />}
                </section>
                {data.enrolled && <SubjectLessons subjectId={data.id} topics={data.topics} />}
              </div>
            </div>

            <OtherSubjects currentId={data.id} />
            {own && <EditSubjectDialog subject={data} open={editing} onClose={() => setEditing(false)} />}
            <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this subject?">
              <p>This removes its topics, questions, materials and your progress in it. It cannot be undone.</p>
              <div className="flex justify-end gap-3">
                <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
                  Keep it
                </Button>
                <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>
                  Delete subject
                </Button>
              </div>
            </Dialog>
          </div>
        );
      }}
    </QueryBoundary>
  );
}

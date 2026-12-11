import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CategoryField } from "../components/CategoryField";
import { ArrowDownIcon, ArrowUpIcon, CheckIcon, CloseIcon } from "../components/Icons";
import { PageBand } from "../components/PageBand";
import { SubjectLessons } from "../components/SubjectLessons";
import { Button, FormError, TextArea, TextInput, errorMessage, useInvalidate } from "../components/ui";
import { post, request, type Subject, type SubjectDetail, type SyllabusPreview } from "../lib/api";

const MAX_TOPICS = 40;
const STEPS = ["Basics", "Topics", "Lessons"] as const;

type Step = 1 | 2 | 3;
type Source = "type" | "syllabus";

const SOURCES: { value: Source; label: string }[] = [
  { value: "type", label: "Type them" },
  { value: "syllabus", label: "Read my syllabus" },
];

const WARNING_TEXT: Record<string, string> = {
  no_name_found: "We could not find the course title. Check the name in step 1.",
  no_topics_found: "We could not find a topic list. Add the topics yourself, or try another file.",
  few_topics: "Only a few topics were found. Check the list against your syllabus.",
  no_text_layer: "This looks like a scanned file, so little text could be read.",
};

interface DraftTopic {
  key: number;
  name: string;
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function StepBar({ step }: { step: Step }) {
  return (
    <ol aria-label="Steps" className="mb-5 grid max-w-2xl grid-cols-3 gap-3">
      {STEPS.map((label, index) => {
        const number = index + 1;
        const state = number < step ? "done" : number === step ? "current" : "next";
        return (
          <li
            key={label}
            aria-current={state === "current" ? "step" : undefined}
            className={`flex items-center gap-2 border-t-2 pt-2 text-sm font-medium ${
              state === "next" ? "border-line text-ink-soft" : state === "current" ? "border-accent text-ink" : "border-ink text-ink"
            }`}
          >
            <span
              className={`num flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                state === "current" ? "bg-accent-fill text-on-accent" : state === "done" ? "bg-ink text-surface" : "border border-line"
              }`}
            >
              {state === "done" ? <CheckIcon className="h-3.5 w-3.5" /> : number}
            </span>
            <span className="min-w-0">
              {label}
              {number === 3 && <span className="text-ink-soft max-sm:hidden"> (optional)</span>}
              {state === "done" && <span className="sr-only">, done</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** One input per topic. Enter starts the next topic; pasting several lines adds one topic per line. */
function TopicEditor({ topics, onChange }: { topics: DraftTopic[]; onChange: (next: DraftTopic[]) => void }) {
  const nextKey = useRef(10_000);
  const [focusKey, setFocusKey] = useState<number | null>(null);
  useEffect(() => {
    if (focusKey !== null) document.getElementById(`topic-${focusKey}`)?.focus();
  }, [focusKey]);

  const fresh = (name: string): DraftTopic => ({ key: nextKey.current++, name: name.slice(0, 160) });
  const insertAfter = (index: number, names: string[]) => {
    const added = names.map(fresh).slice(0, MAX_TOPICS - topics.length);
    if (added.length === 0) return;
    onChange([...topics.slice(0, index + 1), ...added, ...topics.slice(index + 1)]);
    setFocusKey(added[added.length - 1].key);
  };
  const move = (index: number, offset: number) => {
    const next = [...topics];
    const [item] = next.splice(index, 1);
    next.splice(index + offset, 0, item);
    onChange(next);
  };
  const paste = (event: ClipboardEvent<HTMLInputElement>, index: number) => {
    const lines = event.clipboardData
      .getData("text")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length < 2) return;
    event.preventDefault();
    if (topics[index].name.trim()) {
      insertAfter(index, lines);
      return;
    }
    const [first, ...rest] = lines;
    const filled = topics.map((topic, i) => (i === index ? { ...topic, name: first.slice(0, 160) } : topic));
    const added = rest.map(fresh).slice(0, MAX_TOPICS - topics.length);
    onChange([...filled.slice(0, index + 1), ...added, ...filled.slice(index + 1)]);
    setFocusKey(added.length > 0 ? added[added.length - 1].key : topics[index].key);
  };

  return (
    <div className="space-y-2">
      <p className="label">Topics, in the order you study them</p>
      <p className="text-sm text-ink-soft">Press Enter for the next topic. Pasting a list adds one topic per line.</p>
      <ol className="space-y-2">
        {topics.map((topic, index) => (
          <li key={topic.key} className="flex items-center gap-1">
            <span aria-hidden className="num w-7 shrink-0 text-right text-ink-soft">
              {index + 1}
            </span>
            <input
              id={`topic-${topic.key}`}
              aria-label={`Topic ${index + 1}`}
              value={topic.name}
              maxLength={160}
              onChange={(event) => onChange(topics.map((t) => (t.key === topic.key ? { ...t, name: event.target.value } : t)))}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                insertAfter(index, [""]);
              }}
              onPaste={(event) => paste(event, index)}
              className="min-h-11 min-w-0 flex-1 rounded-lg border border-line bg-muted px-3 py-2 text-ink"
            />
            <button
              type="button"
              className="flex min-h-11 min-w-10 items-center justify-center rounded-md text-ink-soft hover:bg-muted hover:text-ink disabled:opacity-30"
              disabled={index === 0}
              onClick={() => move(index, -1)}
              aria-label={`Move topic ${index + 1} up`}
            >
              <ArrowUpIcon className="h-5 w-5" />
            </button>
            <button
              type="button"
              className="flex min-h-11 min-w-10 items-center justify-center rounded-md text-ink-soft hover:bg-muted hover:text-ink disabled:opacity-30"
              disabled={index === topics.length - 1}
              onClick={() => move(index, 1)}
              aria-label={`Move topic ${index + 1} down`}
            >
              <ArrowDownIcon className="h-5 w-5" />
            </button>
            <button
              type="button"
              className="flex min-h-11 min-w-10 items-center justify-center rounded-md text-danger hover:bg-danger-soft disabled:opacity-30"
              disabled={topics.length === 1}
              onClick={() => onChange(topics.filter((t) => t.key !== topic.key))}
              aria-label={`Remove topic ${index + 1}`}
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </li>
        ))}
      </ol>
      {topics.length < MAX_TOPICS && (
        <Button variant="ghost" onClick={() => insertAfter(topics.length - 1, [""])}>
          Add a topic
        </Button>
      )}
    </div>
  );
}

/** "New subject" in three steps. Nothing is saved until step 2 is confirmed, so leaving early leaves nothing behind. */
export function NewSubjectPage() {
  const navigate = useNavigate();
  const invalidate = useInvalidate();
  const [params] = useSearchParams();
  const fromSyllabus = params.get("from") === "syllabus";
  const [step, setStep] = useState<Step>(fromSyllabus ? 2 : 1);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [source, setSource] = useState<Source>(fromSyllabus ? "syllabus" : "type");
  const [preview, setPreview] = useState<SyllabusPreview | null>(null);
  const [topics, setTopics] = useState<DraftTopic[]>([{ key: 0, name: "" }]);
  const [created, setCreated] = useState<SubjectDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const firstStep = useRef(true);
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: () => request<Subject[]>("/subjects") });

  // Each step change moves focus to the new step's heading, so screen readers announce it.
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    heading.current?.focus();
  }, [step]);

  const go = (next: Step) => {
    setError(null);
    setStep(next);
  };

  const read = useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append("file", file);
      return request<SyllabusPreview>("/syllabus/preview", { method: "POST", body: form });
    },
    onSuccess: (result) => {
      setPreview(result);
      setTopics(result.topics.length ? result.topics.map((topicName, index) => ({ key: index, name: topicName })) : [{ key: 0, name: "" }]);
      if (!name.trim()) setName(result.name);
    },
    onError: (caught) => setError(errorMessage(caught)),
  });

  const create = useMutation({
    mutationFn: (names: string[]) => post<SubjectDetail>("/syllabus/confirm", { name: name.trim(), description, category, topics: names }),
    onSuccess: async (subject) => {
      await invalidate("subjects", "overview", "categories");
      setCreated(subject);
      go(3);
    },
    onError: (caught) => setError(errorMessage(caught)),
  });

  const nextFromBasics = (event: FormEvent) => {
    event.preventDefault();
    if (subjects.data?.some((subject) => !subject.is_builtin && sameName(subject.name, name))) {
      setError("You already have a subject with this name.");
      return;
    }
    go(2);
  };

  const submitTopics = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const names = topics.map((topic) => topic.name.trim()).filter(Boolean);
    const repeated = names.find((topicName, index) => names.findIndex((other) => sameName(other, topicName)) !== index);
    if (!name.trim()) setError("Add a subject name first: go back to step 1.");
    else if (names.length === 0) setError("Add at least one topic.");
    else if (repeated) setError(`"${repeated}" is in the list twice.`);
    else create.mutate(names);
  };

  const showEditor = source === "type" || preview !== null;

  return (
    <div>
      <PageBand compact>
        <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
          <Link to="/learn" className="inline-flex min-h-11 items-center hover:underline">
            Subjects
          </Link>
        </nav>
        <h1 className="text-2xl font-extrabold [font-stretch:100%] sm:text-3xl md:text-4xl">New subject</h1>
      </PageBand>

      <StepBar step={step} />

      <div className="max-w-2xl rounded-xl bg-surface p-4 lg:p-6">
        {step === 1 && (
          <form onSubmit={nextFromBasics} className="space-y-4">
            <h2 ref={heading} tabIndex={-1} className="text-xl">
              Basics
            </h2>
            <TextInput label="Subject name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={160} />
            <CategoryField value={category} onChange={setCategory} />
            <TextArea label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} />
            <p className="text-sm text-ink-soft">Only you can see subjects you create.</p>
            <FormError message={error} />
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => navigate("/learn")}>
                Cancel
              </Button>
              <Button type="submit">Next: topics</Button>
            </div>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={submitTopics} className="space-y-5">
            <div>
              <h2 ref={heading} tabIndex={-1} className="text-xl">
                Topics
              </h2>
              {name.trim() && (
                <p className="mt-1 text-ink-soft">
                  For <span className="font-semibold text-ink">{name.trim()}</span>
                </p>
              )}
            </div>
            <fieldset>
              <legend className="label mb-2">How do you want to add them?</legend>
              <div className="grid max-w-sm grid-cols-2 gap-1 rounded-full border border-line bg-muted p-1">
                {SOURCES.map((option) => (
                  <label
                    key={option.value}
                    className={`flex min-h-10 cursor-pointer items-center justify-center rounded-full px-2 text-center text-sm font-medium has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
                      source === option.value ? "bg-surface text-ink shadow-sm" : "text-ink-soft hover:text-ink"
                    }`}
                  >
                    <input
                      type="radio"
                      name="source"
                      value={option.value}
                      checked={source === option.value}
                      onChange={() => setSource(option.value)}
                      className="sr-only"
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>

            {source === "syllabus" && (
              <div className="space-y-3 rounded-md bg-muted p-4">
                <p>We read your syllabus and propose its topics. You can fix anything before the subject is saved.</p>
                <p className="text-sm text-ink-soft">PDF, DOCX, PPTX or TXT, up to 15 MB. The file itself is not kept.</p>
                <input
                  ref={fileInput}
                  type="file"
                  className="sr-only"
                  tabIndex={-1}
                  aria-label="Choose your syllabus file"
                  accept=".pdf,.docx,.pptx,.txt,.md"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    setError(null);
                    if (file) read.mutate(file);
                  }}
                />
                <Button variant={preview ? "secondary" : "primary"} loading={read.isPending} onClick={() => fileInput.current?.click()}>
                  {preview ? "Choose another file" : "Choose syllabus"}
                </Button>
                {preview?.warnings.map((warning) => (
                  <p key={warning} className="rounded-md bg-surface px-3 py-2 text-sm">
                    {WARNING_TEXT[warning] ?? warning}
                  </p>
                ))}
                {preview?.code && <p className="num text-sm text-ink-soft">Course code found: {preview.code}</p>}
              </div>
            )}

            {showEditor && <TopicEditor topics={topics} onChange={setTopics} />}

            <FormError message={error} />
            <div className="flex flex-wrap justify-end gap-3">
              <Button variant="secondary" className="mr-auto" onClick={() => go(1)}>
                Back
              </Button>
              <Button type="submit" loading={create.isPending} disabled={!showEditor}>
                Create subject
              </Button>
            </div>
          </form>
        )}

        {step === 3 && created && (
          <div className="space-y-5">
            <div>
              <h2 ref={heading} tabIndex={-1} className="text-xl">
                Subject saved
              </h2>
              <p className="mt-1 text-ink-soft">
                <span className="font-semibold text-ink">{created.name}</span> is saved with {created.topics.length} topic
                {created.topics.length === 1 ? "" : "s"}. Add lesson files now, or later from the subject page.
              </p>
            </div>
            <SubjectLessons subjectId={created.id} topics={created.topics} />
            <div className="flex justify-end">
              <Button onClick={() => navigate(`/learn/subjects/${created.id}`)}>Open subject</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

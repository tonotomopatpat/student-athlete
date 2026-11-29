import { useMutation, useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  Dialog,
  PageHeader,
  FormError,
  QueryBoundary,
  TextArea,
  TextInput,
  errorMessage,
  useInvalidate,
  useToast,
} from "../components/ui";
import { CourseCard } from "../components/CourseCard";
import { SyllabusDialog } from "../components/SyllabusDialog";
import { post, request, type Subject, type SubjectDetail } from "../lib/api";

function EnrollRow({ subject }: { subject: Subject }) {
  const invalidate = useInvalidate();
  const toast = useToast();
  const enroll = useMutation({
    mutationFn: () => post(`/subjects/${subject.id}/enroll`),
    onSuccess: () => {
      toast(`Enrolled in ${subject.name}`);
      return invalidate("subjects", "overview", "subject");
    },
    onError: (caught) => toast(errorMessage(caught), "error"),
  });
  return (
    <CourseCard
      subject={subject}
      action={
        <Button variant="secondary" className="w-full" loading={enroll.isPending} onClick={() => enroll.mutate()}>
          Enroll
        </Button>
      }
    />
  );
}

function NewSubjectDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const invalidate = useInvalidate();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: () => post<SubjectDetail>("/subjects", { name, description }),
    onSuccess: async (subject) => {
      await invalidate("subjects", "overview");
      setName("");
      setDescription("");
      onClose();
      navigate(`/learn/subjects/${subject.id}`);
    },
    onError: (caught) => setError(errorMessage(caught)),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    create.mutate();
  };
  return (
    <Dialog open={open} onClose={onClose} title="New subject">
      <form onSubmit={submit} className="space-y-4">
        <TextInput label="Subject name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={160} />
        <TextArea label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} />
        <p className="text-sm text-ink-soft">Only you can see subjects you create.</p>
        <FormError message={error} />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={create.isPending}>
            Create subject
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function LearnPage() {
  const [creating, setCreating] = useState(false);
  const [fromSyllabus, setFromSyllabus] = useState(false);
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: () => request<Subject[]>("/subjects") });
  const overview = useQuery({ queryKey: ["overview"], queryFn: () => request<SubjectDetail[]>("/overview") });
  return (
    <div className="space-y-10">
      <PageHeader
        title="Learn"
        action={
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setFromSyllabus(true)}>Start from your syllabus</Button>
            <Button variant="secondary" onClick={() => setCreating(true)}>
              New subject
            </Button>
          </div>
        }
      />

      <section aria-labelledby="mine-heading">
        <h2 id="mine-heading" className="mb-3 text-lg">
          Your subjects
        </h2>
        <QueryBoundary query={overview}>
          {(mine) =>
            mine.length === 0 ? (
              <p className="text-ink-soft">None yet. Upload a syllabus or enroll in a subject below.</p>
            ) : (
              <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {mine.map((subject) => (
                  <CourseCard key={subject.id} subject={subject} detail={subject} />
                ))}
              </ul>
            )
          }
        </QueryBoundary>
      </section>

      <QueryBoundary query={subjects}>
        {(all) => {
          const others = all.filter((subject) => !subject.enrolled);
          if (others.length === 0) return null;
          return (
            <section aria-labelledby="others-heading">
              <h2 id="others-heading" className="mb-3 text-lg">
                Other subjects
              </h2>
              <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {others.map((subject) => (
                  <EnrollRow key={subject.id} subject={subject} />
                ))}
              </ul>
            </section>
          );
        }}
      </QueryBoundary>
      <NewSubjectDialog open={creating} onClose={() => setCreating(false)} />
      <SyllabusDialog open={fromSyllabus} onClose={() => setFromSyllabus(false)} />
    </div>
  );
}

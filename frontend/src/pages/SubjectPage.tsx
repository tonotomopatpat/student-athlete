import { useMutation, useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Button,
  Dialog,
  FormError,
  Mastery,
  QueryBoundary,
  TextInput,
  errorMessage,
  useInvalidate,
  useToast,
} from "../components/ui";
import { CoursePage, topicAction } from "../components/CourseLayout";
import { SubjectLessons } from "../components/SubjectLessons";
import { del, post, request, type SubjectDetail, type Topic } from "../lib/api";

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

export function SubjectPage() {
  const { subjectId } = useParams();
  const navigate = useNavigate();
  const invalidate = useInvalidate();
  const toast = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);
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
        return (
          <CoursePage
            subject={data}
            actions={
              <div className="flex gap-2">
                {!own && (
                  <Button
                    variant="secondary"
                    className="border-white/70 text-white hover:bg-white/10"
                    loading={toggleEnroll.isPending}
                    onClick={() => toggleEnroll.mutate(data.enrolled)}
                  >
                    {data.enrolled ? "Leave" : "Enroll"}
                  </Button>
                )}
                {own && (
                  <Button variant="secondary" className="border-white/70 text-white hover:bg-white/10" onClick={() => setConfirmDelete(true)}>
                    Delete
                  </Button>
                )}
              </div>
            }
          >
            <h1 className="sr-only">{data.name}</h1>
            {(data.description || data.is_sample) && (
              <p className="max-w-prose text-ink-soft">
                {data.description}
                {data.is_sample && " (Sample content.)"}
              </p>
            )}

            <section aria-labelledby="topics-heading">
              <h2 id="topics-heading" className="mb-3 text-lg">
                Topics
              </h2>
              {data.topics.length === 0 ? (
                <p className="text-ink-soft">No topics yet.</p>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line text-ink-soft">
                    <tr>
                      <th className="w-8 py-2 font-medium">#</th>
                      <th className="py-2 font-medium">Topic</th>
                      <th className="w-48 py-2 font-medium">Mastery</th>
                      <th className="hidden py-2 text-right font-medium sm:table-cell">Questions</th>
                      <th className="py-2 text-right font-medium">
                        <span className="sr-only">Action</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.topics.map((topic, index) => {
                      const action = topicAction(topic);
                      return (
                        <tr key={topic.id}>
                          <td className="num py-3 text-ink-soft">{index + 1}</td>
                          <td className="py-3 pr-4">
                            <Link to={`/learn/topics/${topic.id}`} className="text-base font-medium hover:underline">
                              {topic.name}
                            </Link>
                          </td>
                          <td className="py-3">
                            <Mastery value={topic.diagnostic_done ? topic.mastery : null} label={`${topic.name} mastery`} />
                          </td>
                          <td className="num hidden py-3 text-right sm:table-cell">{topic.question_count}</td>
                          <td className="py-3 pl-4 text-right">
                            {data.enrolled && (
                              <Link to={action.to} className="font-medium text-accent hover:underline">
                                {action.label}
                              </Link>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
              {own && <AddTopic subjectId={data.id} />}
            </section>

            {data.enrolled && <SubjectLessons subjectId={data.id} topics={data.topics} />}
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
          </CoursePage>
        );
      }}
    </QueryBoundary>
  );
}

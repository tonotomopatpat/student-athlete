import { useMutation } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { del, patch, put, type SubjectDetail, type Topic } from "../lib/api";
import { moveItem } from "../lib/topics";
import { Button, Dialog, FormError, TextInput, errorMessage, useInvalidate, useToast } from "./ui";

const REFRESH = ["subject", "subjects", "overview", "recommendation", "topic", "schedule"];

function RenameForm({ topic, onClose }: { topic: Topic; onClose: () => void }) {
  const invalidate = useInvalidate();
  const [name, setName] = useState(topic.name);
  const rename = useMutation({
    mutationFn: () => patch<Topic>(`/topics/${topic.id}`, { name }),
    onSuccess: async () => {
      await invalidate(...REFRESH);
      onClose();
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    rename.mutate();
  };
  return (
    <form onSubmit={submit} className="max-w-md space-y-3 py-2">
      <TextInput label="Topic name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={160} autoFocus />
      <FormError message={rename.error ? errorMessage(rename.error) : null} />
      <div className="flex gap-3">
        <Button type="submit" loading={rename.isPending} disabled={name.trim() === topic.name}>
          Save
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function EditTopics({ subject }: { subject: SubjectDetail }) {
  const invalidate = useInvalidate();
  const toast = useToast();
  const [renaming, setRenaming] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Topic | null>(null);
  const [focus, setFocus] = useState<{ id: number; step: -1 | 1 } | null>(null);
  const ids = subject.topics.map((topic) => topic.id);

  const move = useMutation({
    mutationFn: ({ index, step }: { index: number; step: -1 | 1 }) =>
      put<SubjectDetail>(`/subjects/${subject.id}/topics/order`, { topic_ids: moveItem(ids, index, step) }),
    onSuccess: () => invalidate(...REFRESH),
    onError: (caught) => toast(errorMessage(caught), "error"),
  });
  const remove = useMutation({
    mutationFn: (topic: Topic) => del(`/topics/${topic.id}`),
    onSuccess: async () => {
      await invalidate(...REFRESH);
      setDeleting(null);
      toast("Topic deleted");
    },
    onError: (caught) => {
      setDeleting(null);
      toast(errorMessage(caught), "error");
    },
  });

  // Keep keyboard focus on the moved topic; at the top or bottom its button is disabled, so use the other one.
  useEffect(() => {
    if (!focus) return;
    const button = (step: number) => document.getElementById(`move-${step}-${focus.id}`) as HTMLButtonElement | null;
    const target = button(focus.step);
    (target && !target.disabled ? target : button(-focus.step))?.focus();
  }, [focus, subject.topics]);

  if (subject.topics.length === 0) return <p className="text-ink-soft">No topics yet.</p>;
  return (
    <>
      <ol className="divide-y divide-line border-y border-line">
        {subject.topics.map((topic, index) => (
          <li key={topic.id} className="py-2">
            {renaming === topic.id ? (
              <RenameForm topic={topic} onClose={() => setRenaming(null)} />
            ) : (
              <div className="flex flex-wrap items-center gap-x-3">
                <span aria-hidden className="num w-6 text-sm text-ink-soft">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1 basis-40 break-words font-medium">{topic.name}</span>
                <div className="flex flex-wrap">
                  <Button variant="ghost" aria-label={`Rename ${topic.name}`} onClick={() => setRenaming(topic.id)}>
                    Rename
                  </Button>
                  {([-1, 1] as const).map((step) => (
                    <Button
                      key={step}
                      id={`move-${step}-${topic.id}`}
                      variant="ghost"
                      aria-label={`Move ${topic.name} ${step < 0 ? "up" : "down"}`}
                      disabled={move.isPending || (step < 0 ? index === 0 : index === ids.length - 1)}
                      onClick={() => {
                        setFocus({ id: topic.id, step });
                        move.mutate({ index, step });
                      }}
                    >
                      {step < 0 ? "Move up" : "Move down"}
                    </Button>
                  ))}
                  <Button variant="ghost" aria-label={`Delete ${topic.name}`} onClick={() => setDeleting(topic)}>
                    Delete
                  </Button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>
      <Dialog open={deleting !== null} onClose={() => setDeleting(null)} title={`Delete "${deleting?.name ?? ""}"?`}>
        <p>
          This removes the topic, the questions you added to it and your mastery for it. Notes in it stay in the subject.
          It cannot be undone.
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setDeleting(null)}>
            Keep it
          </Button>
          <Button variant="danger" loading={remove.isPending} onClick={() => deleting && remove.mutate(deleting)}>
            Delete topic
          </Button>
        </div>
      </Dialog>
    </>
  );
}

import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { patch, type SubjectDetail } from "../lib/api";
import { Button, Dialog, FormError, TextArea, TextInput, errorMessage, useInvalidate } from "./ui";

export function EditSubjectDialog({ subject, open, onClose }: { subject: SubjectDetail; open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Edit subject">
      {/* Mounted only while open, so the fields start from the saved values each time. */}
      {open && <EditSubjectForm subject={subject} onClose={onClose} />}
    </Dialog>
  );
}

function EditSubjectForm({ subject, onClose }: { subject: SubjectDetail; onClose: () => void }) {
  const invalidate = useInvalidate();
  const [name, setName] = useState(subject.name);
  const [description, setDescription] = useState(subject.description);
  const save = useMutation({
    mutationFn: () => patch<SubjectDetail>(`/subjects/${subject.id}`, { name, description }),
    onSuccess: async () => {
      await invalidate("subject", "subjects", "overview", "topic", "schedule", "recommendation");
      onClose();
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <TextInput label="Name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={160} />
      <TextArea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} />
      <FormError message={save.error ? errorMessage(save.error) : null} />
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          Save
        </Button>
      </div>
    </form>
  );
}

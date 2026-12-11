import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { post, request } from "../lib/api";
import { studentCount, type ContentRequest, type RequestKind, type RequestSuggestion } from "../lib/requests";
import { Button, Dialog, FormError, TextInput, errorMessage, useInvalidate, useToast } from "./ui";

const SEARCH_DELAY_MS = 250;

/**
 * Ask for a premade subject, or a topic in a premade subject. Matching requests are suggested while typing,
 * so 100 students asking for the same thing add up to one request instead of 100.
 */
export function RequestDialog({
  kind,
  subject,
  open,
  onClose,
}: {
  kind: RequestKind;
  subject?: { id: number; name: string };
  open: boolean;
  onClose: () => void;
}) {
  const invalidate = useInvalidate();
  const toast = useToast();
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(name.trim()), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [name]);

  const suggestions = useQuery({
    queryKey: ["requests", "search", kind, subject?.id ?? null, query],
    queryFn: () => {
      const params = new URLSearchParams({ kind, q: query });
      if (subject) params.set("subject_id", String(subject.id));
      return request<RequestSuggestion[]>(`/requests/search?${params}`);
    },
    enabled: open && query.length >= 2,
  });

  const close = () => {
    setName("");
    setQuery("");
    setError(null);
    onClose();
  };

  const send = useMutation({
    mutationFn: (requested: string) =>
      post<ContentRequest>("/requests", { kind, name: requested, subject_id: subject?.id ?? null }),
    onSuccess: async (sent) => {
      await invalidate("requests");
      toast(sent.student_count > 1 ? `Added. ${studentCount(sent.student_count)} asked for this.` : "Request sent");
      close();
    },
    onError: (caught) => setError(errorMessage(caught)),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    send.mutate(name);
  };

  const what = kind === "subject" ? "subject" : "topic";
  const matches = query.length >= 2 ? (suggestions.data ?? []) : [];
  return (
    <Dialog open={open} onClose={close} title={subject ? `Request a topic in ${subject.name}` : "Request a subject"}>
      <form onSubmit={submit} className="space-y-4">
        <TextInput
          label={kind === "subject" ? "Subject name" : "Topic name"}
          hint="The team adds the most requested ones first. You can have up to 10 open requests."
          value={name}
          onChange={(event) => setName(event.target.value)}
          minLength={2}
          maxLength={120}
          required
          autoFocus
        />
        {matches.length > 0 && (
          <section aria-label="Already requested" className="space-y-2">
            <p className="text-sm font-semibold">Already requested</p>
            <ul className="divide-y divide-line border-y border-line">
              {matches.map((match) => (
                <li key={match.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block font-medium">{match.name}</span>
                    <span className="num block text-sm text-ink-soft">{studentCount(match.student_count)}</span>
                  </span>
                  {match.mine ? (
                    <span className="shrink-0 text-sm text-ink-soft">You asked</span>
                  ) : (
                    <Button
                      variant="secondary"
                      className="shrink-0"
                      loading={send.isPending && send.variables === match.name}
                      onClick={() => {
                        setError(null);
                        send.mutate(match.name);
                      }}
                    >
                      Add mine
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        <FormError message={error} />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" loading={send.isPending && send.variables === name}>
            Request this {what}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

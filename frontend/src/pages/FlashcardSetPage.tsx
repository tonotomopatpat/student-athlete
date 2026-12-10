import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { StudyDeck } from "../components/flashcards/StudyDeck";
import { Panel, Surface } from "../components/Layout";
import { PageBand } from "../components/PageBand";
import { Button, Dialog, LinkButton, QueryBoundary, errorMessage, useToast } from "../components/ui";
import { del, post, request } from "../lib/api";
import { shuffle, type Flashcard, type FlashcardSet } from "../lib/flashcards";
import { relativeDay } from "../lib/time";

type Mode = "due" | "all";

/**
 * Due cards are scheduled with Leitner boxes: each answer sets when the card comes back. "All cards" is
 * plain practice and saves nothing. Neither changes mastery.
 */
function Study({ set }: { set: FlashcardSet }) {
  const client = useQueryClient();
  const toast = useToast();
  // Picked once, so the deck does not switch while the due count drops during a session.
  const [mode, setMode] = useState<Mode>(() => (set.due_count > 0 ? "due" : "all"));
  const review = useMutation({
    mutationFn: ({ card, knew }: { card: Flashcard; knew: boolean }) =>
      post(`/flashcard-sets/${set.id}/cards/${card.id}/review`, { knew }),
    onSuccess: () => void client.invalidateQueries({ queryKey: ["flashcards"] }),
    onError: (caught) => toast(errorMessage(caught), "error"),
  });
  const [dueAtStart] = useState(() => shuffle(set.cards.filter((card) => set.due_card_ids.includes(card.id))));
  const options: { value: Mode; label: string }[] = [
    { value: "due", label: `Due today (${set.due_count})` },
    { value: "all", label: `All cards (${set.card_count})` },
  ];

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Cards to study" className="inline-flex rounded-full border border-line bg-muted p-1">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={mode === option.value}
            onClick={() => setMode(option.value)}
            className={`num min-h-9 rounded-full px-3 text-sm font-medium sm:px-4 ${
              mode === option.value ? "bg-surface text-ink shadow-sm" : "text-ink-soft hover:text-ink"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
      {mode === "due" && dueAtStart.length === 0 ? (
        <div className="rounded-lg border border-line bg-surface p-6 text-center" role="status">
          <p className="font-display text-2xl">Nothing is due today</p>
          {set.next_due_on && (
            <p className="mt-2 text-ink-soft">Next cards come back {relativeDay(`${set.next_due_on}T00:00:00`).toLowerCase()}.</p>
          )}
          <Button variant="secondary" className="mt-4" onClick={() => setMode("all")}>
            Study all cards
          </Button>
        </div>
      ) : mode === "due" ? (
        <StudyDeck
          key={`${set.updated_at}-due`}
          cards={dueAtStart}
          note="Your answers set when each card comes back. Flashcards do not change your mastery."
          doneNote="Cards you knew come back in a few days. The rest come back tomorrow."
          onMark={(card, knew) => review.mutate({ card, knew })}
          canRestart={false}
        />
      ) : (
        <StudyDeck
          key={`${set.updated_at}-all`}
          cards={set.cards}
          note="Practice only. Answers here are not saved and do not change your mastery."
        />
      )}
    </div>
  );
}

export function FlashcardSetPage() {
  const { setId } = useParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  const toast = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const query = useQuery({ queryKey: ["flashcards", setId], queryFn: () => request<FlashcardSet>(`/flashcard-sets/${setId}`) });
  const remove = useMutation({
    mutationFn: () => del(`/flashcard-sets/${setId}`),
    onSuccess: () => {
      // Drop the deleted set from the cache first, so nothing refetches it.
      client.removeQueries({ queryKey: ["flashcards", setId] });
      void client.invalidateQueries({ queryKey: ["flashcards"] });
      toast("Set deleted");
      navigate("/flashcards", { replace: true });
    },
    onError: (caught) => {
      setConfirmDelete(false);
      toast(errorMessage(caught), "error");
    },
  });

  return (
    <QueryBoundary query={query}>
      {(set) => (
        <div>
          <PageBand compact>
            <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
              <Link to="/flashcards" className="inline-flex min-h-9 items-center hover:underline">
                Flashcards
              </Link>
            </nav>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <h1 className="break-words font-display text-3xl lg:text-4xl">{set.title}</h1>
                {set.description && <p className="mt-2 max-w-prose text-ink-soft">{set.description}</p>}
                <p className="num mt-1 text-sm text-ink-soft">
                  {set.card_count} cards{set.subject_name && ` · ${set.subject_name}`}
                </p>
              </div>
              <div className="flex gap-2">
                <LinkButton to={`/flashcards/${set.id}/edit`} variant="secondary">
                  Edit
                </LinkButton>
                <Button variant="secondary" onClick={() => setConfirmDelete(true)}>
                  Delete
                </Button>
              </div>
            </div>
          </PageBand>

          <Surface className="min-h-[calc(100dvh-14rem)]">
            <div className="mx-auto max-w-3xl space-y-8">
              {/* Remounts after an edit so the deck never shows old cards. */}
              <Study key={set.updated_at} set={set} />
              <Panel id="terms-heading" title="Terms in this set" flush>
                <ul className="divide-y divide-line">
                  {set.cards.map((card) => (
                    <li key={card.id} className="grid gap-1 py-3 sm:grid-cols-[1fr_2fr] sm:gap-4">
                      <p className="whitespace-pre-wrap break-words font-medium">{card.term}</p>
                      <p className="whitespace-pre-wrap break-words">{card.definition}</p>
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>
          </Surface>

          <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this set?">
            <p>This removes the set and its {set.card_count} cards. It cannot be undone.</p>
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
                Keep it
              </Button>
              <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>
                Delete set
              </Button>
            </div>
          </Dialog>
        </div>
      )}
    </QueryBoundary>
  );
}

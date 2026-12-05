import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { StudyDeck } from "../components/flashcards/StudyDeck";
import { Panel, Surface } from "../components/Layout";
import { onBand, PageBand } from "../components/PageBand";
import { Button, Dialog, LinkButton, QueryBoundary, errorMessage, useToast } from "../components/ui";
import { del, request } from "../lib/api";
import type { FlashcardSet } from "../lib/flashcards";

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
            <nav aria-label="Breadcrumb" className="text-sm text-white/80">
              <Link to="/flashcards" className="inline-flex min-h-9 items-center hover:underline">
                Flashcards
              </Link>
            </nav>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <h1 className="break-words font-serif text-3xl lg:text-4xl">{set.title}</h1>
                {set.description && <p className="mt-2 max-w-prose text-white/90">{set.description}</p>}
                <p className="num mt-1 text-sm text-white/80">
                  {set.card_count} cards{set.subject_name && ` · ${set.subject_name}`}
                </p>
              </div>
              <div className="flex gap-2">
                <LinkButton to={`/flashcards/${set.id}/edit`} variant="secondary" className={onBand}>
                  Edit
                </LinkButton>
                <Button variant="secondary" className={onBand} onClick={() => setConfirmDelete(true)}>
                  Delete
                </Button>
              </div>
            </div>
          </PageBand>

          <Surface className="min-h-[calc(100dvh-14rem)]">
            <div className="mx-auto max-w-3xl space-y-8">
              {/* Remounts after an edit so the deck never shows old cards. */}
              <StudyDeck key={set.updated_at} cards={set.cards} />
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

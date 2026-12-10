import { useState, type KeyboardEvent } from "react";
import { shuffle, type Flashcard } from "../../lib/flashcards";
import { Button } from "../ui";

const face =
  "absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-y-auto rounded-lg border border-line bg-surface p-6 text-center [backface-visibility:hidden]";

/**
 * Flip-through study. Answers never change mastery: a student's own "I knew it" is not reliable evidence.
 * With onMark, each answer is also passed on (the set page uses it to schedule the card's next review).
 */
export function StudyDeck({
  cards,
  note,
  doneNote,
  onMark,
  canRestart = true,
}: {
  cards: Flashcard[];
  note: string;
  doneNote?: string;
  onMark?: (card: Flashcard, knew: boolean) => void;
  /** Off for scheduled study, so a student cannot push cards up several boxes in one sitting. */
  canRestart?: boolean;
}) {
  const [deck, setDeck] = useState(cards);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [missed, setMissed] = useState<Flashcard[]>([]);
  const [done, setDone] = useState(false);

  const start = (next: Flashcard[]) => {
    setDeck(next);
    setIndex(0);
    setFlipped(false);
    setMissed([]);
    setDone(false);
  };
  const go = (step: number) => {
    const next = index + step;
    if (next < 0 || next >= deck.length) return;
    setIndex(next);
    setFlipped(false);
  };
  const mark = (knew: boolean) => {
    const current = deck[index];
    onMark?.(current, knew);
    setMissed((list) => (knew ? list.filter((card) => card !== current) : list.includes(current) ? list : [...list, current]));
    if (index === deck.length - 1) setDone(true);
    else go(1);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowRight") go(1);
    if (event.key === "ArrowLeft") go(-1);
  };

  if (done) {
    const knew = deck.length - missed.length;
    return (
      <div className="rounded-lg border border-line bg-surface p-6 text-center" role="status">
        <p className="num font-display text-2xl">
          You knew {knew} of {deck.length}
        </p>
        {doneNote && <p className="mt-2 text-ink-soft">{doneNote}</p>}
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          {missed.length > 0 && <Button onClick={() => start(missed)}>Study the {missed.length} again</Button>}
          {canRestart && (
            <Button variant="secondary" onClick={() => start(cards)}>
              Start over
            </Button>
          )}
        </div>
      </div>
    );
  }

  const card = deck[index];
  return (
    <div onKeyDown={onKeyDown} className="space-y-3">
      <button
        type="button"
        onClick={() => setFlipped(!flipped)}
        aria-label={`${flipped ? "Definition" : "Term"}: ${flipped ? card.definition : card.term}. Flip card`}
        className="relative block h-64 w-full [perspective:1200px] sm:h-80"
      >
        {/* Keyed so moving to another card does not animate back through its answer. */}
        <span
          key={index}
          className={`absolute inset-0 transition-transform duration-300 [transform-style:preserve-3d] ${flipped ? "[transform:rotateX(180deg)]" : ""}`}
        >
          <span aria-hidden className={face}>
            <span className="text-sm text-ink-soft">Term</span>
            <span className="max-w-prose break-words text-2xl font-semibold">{card.term}</span>
          </span>
          <span aria-hidden className={`${face} [transform:rotateX(180deg)]`}>
            <span className="text-sm text-ink-soft">Definition</span>
            <span className="max-w-prose break-words text-xl">{card.definition}</span>
          </span>
        </span>
      </button>
      <p className="sr-only" aria-live="polite">
        {flipped ? card.definition : card.term}
      </p>

      <div className="flex flex-wrap justify-center gap-3">
        <Button variant="secondary" onClick={() => mark(false)}>
          Still learning
        </Button>
        <Button onClick={() => mark(true)}>I knew it</Button>
      </div>
      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => go(-1)} disabled={index === 0}>
          Previous
        </Button>
        <p className="num text-sm text-ink-soft">
          {index + 1} / {deck.length}
        </p>
        <Button variant="ghost" onClick={() => go(1)} disabled={index === deck.length - 1}>
          Next
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-soft">
        <p>{note}</p>
        {canRestart && (
          <Button variant="ghost" className="text-sm" onClick={() => start(shuffle(cards))}>
            Shuffle
          </Button>
        )}
      </div>
    </div>
  );
}

export interface Flashcard {
  /** Set on saved cards, so editing a set keeps each card's review schedule. */
  id?: number;
  term: string;
  definition: string;
}

export interface FlashcardSetSummary {
  id: number;
  title: string;
  description: string;
  subject_id: number | null;
  subject_name: string | null;
  card_count: number;
  due_count: number;
  updated_at: string;
}

export interface FlashcardSet extends FlashcardSetSummary {
  cards: (Flashcard & { id: number })[];
  due_card_ids: number[];
  next_due_on: string | null;
}

export const MIN_CARDS = 2;
export const MAX_CARDS = 500;

export type TermSeparator = "tab" | "comma" | "dash";
export type CardSeparator = "line" | "semicolon";

const TERM_SEPARATORS: Record<TermSeparator, string> = { tab: "\t", comma: ",", dash: " - " };
const CARD_SEPARATORS: Record<CardSeparator, RegExp> = { line: /\r?\n/, semicolon: /;/ };

/**
 * Reads pasted text into cards. Each entry is split at the first term separator, so definitions may
 * contain it. Entries missing a side are counted as skipped; blank ones are ignored.
 */
export function parseImport(text: string, term: TermSeparator, card: CardSeparator): { cards: Flashcard[]; skipped: number } {
  const separator = TERM_SEPARATORS[term];
  const cards: Flashcard[] = [];
  let skipped = 0;
  for (const entry of text.split(CARD_SEPARATORS[card])) {
    if (!entry.trim()) continue;
    const at = entry.indexOf(separator);
    const front = at < 0 ? "" : entry.slice(0, at).trim();
    const back = at < 0 ? "" : entry.slice(at + separator.length).trim();
    if (front && back) cards.push({ term: front, definition: back });
    else skipped += 1;
  }
  return { cards, skipped };
}

/** Returns a shuffled copy (Fisher-Yates). `random` is injectable for tests. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** What stops a set from being saved, or null. Rows left completely empty are ignored. */
export function cardsProblem(rows: Flashcard[]): string | null {
  const half = rows.findIndex((row) => Boolean(row.term.trim()) !== Boolean(row.definition.trim()));
  if (half >= 0) return `Card ${half + 1} needs both a term and a definition.`;
  const complete = rows.filter((row) => row.term.trim() && row.definition.trim()).length;
  if (complete < MIN_CARDS) return `Add at least ${MIN_CARDS} cards.`;
  if (complete > MAX_CARDS) return `A set can hold up to ${MAX_CARDS} cards.`;
  return null;
}

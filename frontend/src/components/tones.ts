import type { AgendaItem } from "../lib/agenda";
import type { CommitmentKind } from "../lib/api";
import { KIND_OPTIONS } from "./PlanDialogs";

/** Fixed colors per calendar kind, shared by the Plan calendar and Today's schedule. Always shown with a text label. */
export interface Tone {
  block: string;
  label: string;
  dot: string;
}

const CLASS: Tone = { block: "border-k-class/40 bg-k-class-soft", label: "text-k-class", dot: "bg-k-class" };
const TRAINING: Tone = { block: "border-k-training/40 bg-k-training-soft", label: "text-k-training", dot: "bg-k-training" };
const GAME: Tone = { block: "border-k-game/40 bg-k-game-soft", label: "text-k-game", dot: "bg-k-game" };
const EXAM: Tone = { block: "border-k-exam/40 bg-k-exam-soft", label: "text-k-exam", dot: "bg-k-exam" };
const TRAVEL: Tone = { block: "border-k-travel/40 bg-k-travel-soft", label: "text-k-travel", dot: "bg-k-travel" };
export const STUDY: Tone = { block: "border-dashed border-accent bg-accent-soft", label: "text-accent", dot: "bg-accent" };
export const DUE: Tone = { block: "border-dashed border-deadline-ink bg-deadline", label: "text-deadline-ink", dot: "bg-deadline-ink" };

export const KIND_TONE: Record<CommitmentKind, Tone> = {
  class: CLASS,
  training: TRAINING,
  competition: GAME,
  exam: EXAM,
  travel: TRAVEL,
  other: TRAVEL,
};

export const LEGEND: { label: string; tone: Tone }[] = [
  ...KIND_OPTIONS.filter((option) => option.value !== "other").map((option) => ({ label: option.label, tone: KIND_TONE[option.value] })),
  { label: "Study block (placed by the app)", tone: STUDY },
  { label: "Deadline", tone: DUE },
];

export const kindLabel = (kind: CommitmentKind | undefined) => KIND_OPTIONS.find((option) => option.value === kind)?.label ?? "Busy";

export function toneOf(item: AgendaItem): Tone {
  switch (item.kind) {
    case "session":
      return STUDY;
    case "due":
      return DUE;
    case "commitment":
      return KIND_TONE[item.commitmentKind ?? "other"];
    default: {
      const unknown: never = item.kind;
      throw new Error(`Unknown agenda kind ${String(unknown)}`);
    }
  }
}

import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { subjectColor } from "../components/CourseCard";
import { Surface } from "../components/Layout";
import { PageBand } from "../components/PageBand";
import { LinkButton, QueryBoundary, subjectVar } from "../components/ui";
import { request } from "../lib/api";
import type { FlashcardSetSummary } from "../lib/flashcards";
import { formatDay } from "../lib/time";

export function FlashcardsPage() {
  const sets = useQuery({ queryKey: ["flashcards"], queryFn: () => request<FlashcardSetSummary[]>("/flashcard-sets") });
  return (
    <div>
      <PageBand compact>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-3xl lg:text-4xl">Flashcards</h1>
          <LinkButton to="/flashcards/new">Create set</LinkButton>
        </div>
      </PageBand>
      <Surface className="min-h-[calc(100dvh-14rem)]">
        <QueryBoundary query={sets}>
          {(items) =>
            items.length === 0 ? (
              <div className="max-w-xl space-y-3 rounded-lg border border-line bg-surface p-5">
                <h2 className="text-lg">No sets yet</h2>
                <p className="text-ink-soft">Type your terms and definitions, or paste them from your notes.</p>
                <LinkButton to="/flashcards/new">Create your first set</LinkButton>
              </div>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {items.map((set) => (
                  <li key={set.id} className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-4">
                    <h2 className="text-lg leading-snug">
                      <Link to={`/flashcards/${set.id}`} className="break-words text-accent hover:underline">
                        {set.title}
                      </Link>
                    </h2>
                    <p className="num text-sm font-medium">
                      {set.card_count} cards
                      {set.due_count > 0 && <span className="text-accent"> · {set.due_count} due today</span>}
                    </p>
                    {set.subject_id !== null && (
                      <p className="flex items-center gap-2 text-sm text-ink-soft">
                        <span aria-hidden className="subject-fill h-3 w-3 shrink-0 rounded-sm" style={subjectVar(subjectColor(set.subject_id))} />
                        {set.subject_name}
                      </p>
                    )}
                    <p className="mt-auto pt-2 text-sm text-ink-soft">Edited {formatDay(set.updated_at, "short")}</p>
                  </li>
                ))}
              </ul>
            )
          }
        </QueryBoundary>
      </Surface>
    </div>
  );
}

import { useQuery } from "@tanstack/react-query";
import { subjectColor } from "../lib/subjects";
import { Surface } from "../components/Layout";
import { PageBand } from "../components/PageBand";
import { LinkButton, Pill, QueryBoundary, Row, subjectVar } from "../components/ui";
import { request } from "../lib/api";
import type { FlashcardSetSummary } from "../lib/flashcards";
import { formatDay } from "../lib/time";

export function FlashcardsPage() {
  const sets = useQuery({ queryKey: ["flashcards"], queryFn: () => request<FlashcardSetSummary[]>("/flashcard-sets") });
  return (
    <div>
      <PageBand compact>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold [font-stretch:100%] sm:text-3xl md:text-4xl">Flashcards</h1>
          <LinkButton to="/flashcards/new">Create set</LinkButton>
        </div>
      </PageBand>
      <Surface className="min-h-[calc(100dvh-14rem)]">
        <QueryBoundary query={sets}>
          {(items) =>
            items.length === 0 ? (
              <div className="max-w-xl space-y-3 rounded-xl bg-surface p-5">
                <h2 className="text-lg font-bold">No sets yet</h2>
                <p className="text-ink-soft">Type your terms and definitions, or paste them from your notes.</p>
                <LinkButton to="/flashcards/new">Create your first set</LinkButton>
              </div>
            ) : (
              <ul className="space-y-2">
                {items.map((set) => (
                  <li key={set.id}>
                    <Row
                      to={`/flashcards/${set.id}`}
                      icon={
                        <span
                          aria-hidden
                          className="subject-fill block h-4 w-4 rounded-sm"
                          style={subjectVar(set.subject_id !== null ? subjectColor(set.subject_id) : "#5b5e66")}
                        />
                      }
                      title={<span className="min-w-0 truncate">{set.title}</span>}
                      sub={set.subject_name ?? "No subject"}
                      pills={
                        <>
                          {set.due_count > 0 && <Pill>{set.due_count} due today</Pill>}
                          <Pill>{set.card_count} cards</Pill>
                          <Pill soft>Edited {formatDay(set.updated_at, "short")}</Pill>
                        </>
                      }
                    />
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

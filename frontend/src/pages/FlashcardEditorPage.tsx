import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ImportDialog } from "../components/flashcards/ImportDialog";
import { ArrowDownIcon, ArrowUpIcon, TrashIcon } from "../components/Icons";
import { Panel, Surface } from "../components/Layout";
import { PageBand } from "../components/PageBand";
import { Button, FormError, LinkButton, QueryBoundary, SelectInput, TextArea, TextInput, errorMessage, useInvalidate, useToast } from "../components/ui";
import { post, put, request, type Subject } from "../lib/api";
import { cardsProblem, MAX_CARDS, type Flashcard, type FlashcardSet } from "../lib/flashcards";

interface Row extends Flashcard {
  key: number;
}

const iconButton = "flex min-h-11 min-w-11 items-center justify-center rounded text-ink-soft hover:bg-muted hover:text-ink disabled:opacity-30";

function Editor({ existing }: { existing?: FlashcardSet }) {
  const navigate = useNavigate();
  const invalidate = useInvalidate();
  const toast = useToast();
  const nextKey = useRef(0);
  const makeRow = (card: Flashcard = { term: "", definition: "" }): Row => ({
    id: card.id,
    term: card.term,
    definition: card.definition,
    key: nextKey.current++,
  });
  const [title, setTitle] = useState(existing?.title ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [subjectId, setSubjectId] = useState(existing?.subject_id ? String(existing.subject_id) : "");
  const [rows, setRows] = useState<Row[]>(() => (existing?.cards ?? [undefined, undefined, undefined]).map((card) => makeRow(card)));
  const [focusKey, setFocusKey] = useState<number | null>(null);
  const [importing, setImporting] = useState(false);
  const [changed, setChanged] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: () => request<Subject[]>("/subjects") });

  const edit = (next: Row[]) => {
    setRows(next);
    setChanged(true);
  };
  const addRow = () => {
    const row = makeRow();
    edit([...rows, row]);
    setFocusKey(row.key);
  };
  const move = (index: number, step: number) => {
    const next = [...rows];
    const [row] = next.splice(index, 1);
    next.splice(index + step, 0, row);
    edit(next);
  };

  useEffect(() => {
    if (focusKey === null) return;
    document.querySelector<HTMLTextAreaElement>(`[data-term="${focusKey}"]`)?.focus();
    setFocusKey(null);
  }, [focusKey]);

  // Warn before a refresh or closed tab throws away typed cards.
  useEffect(() => {
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  const save = useMutation({
    mutationFn: () => {
      const body = {
        title,
        description,
        subject_id: subjectId ? Number(subjectId) : null,
        cards: rows.filter((row) => row.term.trim() && row.definition.trim()).map(({ id, term, definition }) => ({ id, term, definition })),
      };
      return existing ? put<FlashcardSet>(`/flashcard-sets/${existing.id}`, body) : post<FlashcardSet>("/flashcard-sets", body);
    },
    onSuccess: async (saved) => {
      setChanged(false);
      await invalidate("flashcards");
      toast(existing ? "Set saved" : "Set created");
      navigate(`/flashcards/${saved.id}`);
    },
    onError: (caught) => setError(errorMessage(caught)),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const problem = title.trim() ? cardsProblem(rows) : "Give your set a title.";
    setError(problem);
    if (!problem) save.mutate();
  };

  // As on most card editors, Tab from the last filled card starts the next one. An empty last card
  // lets Tab move on, so keyboard users are never trapped.
  const onLastTab = (event: KeyboardEvent, row: Row, index: number) => {
    if (event.key !== "Tab" || event.shiftKey || index !== rows.length - 1 || rows.length >= MAX_CARDS) return;
    if (!row.term.trim() && !row.definition.trim()) return;
    event.preventDefault();
    addRow();
  };

  const saveLabel = existing ? "Save set" : "Create set";
  return (
    <div>
      <PageBand compact>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold [font-stretch:100%] sm:text-3xl md:text-4xl">{existing ? "Edit set" : "New flashcard set"}</h1>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setImporting(true)}>
              Import
            </Button>
            <Button type="submit" form="set-form" loading={save.isPending}>
              {saveLabel}
            </Button>
          </div>
        </div>
      </PageBand>

      <Surface className="min-h-[calc(100dvh-14rem)]">
        <form id="set-form" onSubmit={submit} noValidate className="mx-auto max-w-4xl space-y-4">
          <FormError message={error} />
          <Panel id="details-heading" title="Details">
            <div className="grid gap-4 md:grid-cols-2">
              <TextInput
                label="Title"
                placeholder="Skeletal system, week 3"
                value={title}
                maxLength={160}
                required
                onChange={(e) => {
                  setTitle(e.target.value);
                  setChanged(true);
                }}
              />
              <SelectInput
                label="Subject (optional)"
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setChanged(true);
                }}
              >
                <option value="">No subject</option>
                {subjects.data?.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </SelectInput>
              <div className="md:col-span-2">
                <TextArea
                  label="Description (optional)"
                  value={description}
                  maxLength={4000}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setChanged(true);
                  }}
                />
              </div>
            </div>
          </Panel>

          <ol className="space-y-4">
            {rows.map((row, index) => (
              <li key={row.key} className="rounded-xl bg-surface">
                <div className="flex items-center justify-between border-b border-line pl-4 pr-1">
                  <span className="num font-semibold text-ink-soft">{index + 1}</span>
                  <div className="flex">
                    <button type="button" className={iconButton} disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Move card ${index + 1} up`}>
                      <ArrowUpIcon className="h-5 w-5" />
                    </button>
                    <button type="button" className={iconButton} disabled={index === rows.length - 1} onClick={() => move(index, 1)} aria-label={`Move card ${index + 1} down`}>
                      <ArrowDownIcon className="h-5 w-5" />
                    </button>
                    <button type="button" className={iconButton} disabled={rows.length === 1} onClick={() => edit(rows.filter((item) => item.key !== row.key))} aria-label={`Remove card ${index + 1}`}>
                      <TrashIcon className="h-5 w-5" />
                    </button>
                  </div>
                </div>
                <div className="grid gap-4 p-4 md:grid-cols-2 [&_textarea]:min-h-16">
                  <TextArea
                    label={`Term ${index + 1}`}
                    data-term={row.key}
                    value={row.term}
                    maxLength={1000}
                    onChange={(e) => edit(rows.map((item) => (item.key === row.key ? { ...item, term: e.target.value } : item)))}
                  />
                  <TextArea
                    label={`Definition ${index + 1}`}
                    value={row.definition}
                    maxLength={1000}
                    onKeyDown={(e) => onLastTab(e, row, index)}
                    onChange={(e) => edit(rows.map((item) => (item.key === row.key ? { ...item, definition: e.target.value } : item)))}
                  />
                </div>
              </li>
            ))}
          </ol>

          <button
            type="button"
            onClick={addRow}
            disabled={rows.length >= MAX_CARDS}
            className="min-h-14 w-full rounded-md border border-line bg-surface font-medium text-accent hover:border-accent disabled:opacity-50"
          >
            Add card
          </button>
          <FormError message={error} />
          <div className="flex justify-end gap-3">
            <LinkButton to={existing ? `/flashcards/${existing.id}` : "/flashcards"} variant="secondary">
              Cancel
            </LinkButton>
            <Button type="submit" loading={save.isPending}>
              {saveLabel}
            </Button>
          </div>
        </form>
      </Surface>

      <ImportDialog
        open={importing}
        onClose={() => setImporting(false)}
        onImport={(cards) => {
          // Imported cards take the place of rows left empty.
          const kept = rows.filter((row) => row.term.trim() || row.definition.trim());
          edit([...kept, ...cards.map((card) => makeRow(card))].slice(0, MAX_CARDS));
        }}
      />
    </div>
  );
}

function EditExisting({ setId }: { setId: string }) {
  const query = useQuery({ queryKey: ["flashcards", setId], queryFn: () => request<FlashcardSet>(`/flashcard-sets/${setId}`) });
  return <QueryBoundary query={query}>{(set) => <Editor key={set.id} existing={set} />}</QueryBoundary>;
}

export function FlashcardEditorPage() {
  const { setId } = useParams();
  return setId ? <EditExisting setId={setId} /> : <Editor />;
}

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CatalogCard } from "../components/CatalogCard";
import { CategoryField } from "../components/CategoryField";
import { CloseIcon } from "../components/Icons";
import { Surface } from "../components/Layout";
import { onBand, PageBand } from "../components/PageBand";
import { SyllabusDialog } from "../components/SyllabusDialog";
import { Button, Dialog, FormError, QueryBoundary, Skeleton, TextArea, TextInput, errorMessage, useInvalidate } from "../components/ui";
import { post, request, type Subject, type SubjectDetail } from "../lib/api";
import { categoryOptions, matchesSubject, NO_CATEGORY, SOURCE_LABEL, STATUS_LABEL, toSource, toStatus } from "../lib/catalog";

function NewSubjectDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const invalidate = useInvalidate();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: () => post<SubjectDetail>("/subjects", { name, description, category }),
    onSuccess: async (subject) => {
      await invalidate("subjects", "overview", "categories");
      setName("");
      setDescription("");
      setCategory("");
      onClose();
      navigate(`/learn/subjects/${subject.id}`);
    },
    onError: (caught) => setError(errorMessage(caught)),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    create.mutate();
  };
  return (
    <Dialog open={open} onClose={onClose} title="New subject">
      <form onSubmit={submit} className="space-y-4">
        <TextInput label="Subject name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={160} />
        <CategoryField value={category} onChange={setCategory} />
        <TextArea label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} />
        <p className="text-sm text-ink-soft">Only you can see subjects you create.</p>
        <FormError message={error} />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={create.isPending}>
            Create subject
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

const bandSelect =
  "min-h-11 w-full rounded-md border border-white/30 bg-transparent px-1.5 text-sm min-[360px]:px-3 text-white lg:w-auto lg:rounded-none lg:border-0 lg:border-l lg:px-6 lg:py-3 [&>option]:text-ink";

/** White cards, so the placeholders show against the grey results area. */
function CatalogSkeleton() {
  return (
    <div role="status" aria-label="Loading subjects" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
      {[1, 2, 3].map((card) => (
        <div key={card} aria-hidden className="border border-line bg-surface">
          <Skeleton className="h-12 !rounded-none sm:h-20" />
          <div className="space-y-3 p-4">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function LearnPage() {
  const [creating, setCreating] = useState(false);
  const [fromSyllabus, setFromSyllabus] = useState(false);
  // Kept in the address so Back restores the search and filters.
  const [params, setParams] = useSearchParams();
  // Cards just enrolled in or left stay listed until the filters change, so they can be undone.
  const [kept, setKept] = useState<ReadonlySet<number>>(new Set());
  const search = params.get("q") ?? "";
  const status = toStatus(params.get("show"));
  const source = toSource(params.get("by"));
  const category = params.get("cat") ?? "";
  const setParam = (key: "q" | "show" | "by" | "cat", value: string) => {
    const next = new URLSearchParams(params);
    if (value && value !== "all") next.set(key, value);
    else next.delete(key);
    setKept(new Set());
    setParams(next, { replace: true });
  };
  const subjects = useQuery({ queryKey: ["subjects"], queryFn: () => request<Subject[]>("/subjects") });
  const shown =
    subjects.data?.filter((subject) => kept.has(subject.id) || matchesSubject(subject, search, status, source, category)) ?? [];
  const chips = [
    { key: "q" as const, label: search.trim() && `“${search.trim()}”` },
    { key: "cat" as const, label: category && (category === NO_CATEGORY ? "No category" : category) },
    { key: "show" as const, label: status !== "all" && STATUS_LABEL[status] },
    { key: "by" as const, label: source !== "all" && SOURCE_LABEL[source] },
  ].filter((chip) => chip.label);

  return (
    <div>
      <PageBand
        filters={
          <div role="search" aria-label="Filter subjects" className="grid grid-cols-2 items-center gap-2 lg:flex lg:gap-0">
            <input
              type="search"
              aria-label="Search subjects"
              placeholder="Search subjects"
              value={search}
              onChange={(e) => setParam("q", e.target.value)}
              className="col-span-2 min-h-11 w-full rounded-md bg-white px-3 text-ink placeholder:text-ink-soft lg:my-3 lg:mr-6 lg:w-80"
            />
            <select aria-label="Category" value={category} onChange={(e) => setParam("cat", e.target.value)} className={`${bandSelect} col-span-2 lg:col-span-1`}>
              <option value="">All categories</option>
              {categoryOptions(subjects.data ?? []).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <select aria-label="Status" value={status} onChange={(e) => setParam("show", e.target.value)} className={bandSelect}>
              {Object.entries(STATUS_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select aria-label="Added by" value={source} onChange={(e) => setParam("by", e.target.value)} className={bandSelect}>
              {Object.entries(SOURCE_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-serif text-3xl lg:text-5xl">Subjects</h1>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" className={`${onBand} max-sm:px-3 max-sm:text-sm`} onClick={() => setFromSyllabus(true)}>
              Start from your syllabus
            </Button>
            <Button variant="secondary" className={`${onBand} max-sm:px-3 max-sm:text-sm`} onClick={() => setCreating(true)}>
              New subject
            </Button>
          </div>
        </div>
      </PageBand>

      <Surface className="min-h-[calc(100dvh-16rem)] !pt-3 lg:!pt-6">
        {/* One scrolling row on phones, so applied filters do not push the first card down. */}
        <div className="mb-3 flex items-center gap-2 overflow-x-auto sm:flex-wrap lg:mb-5">
          <p role="status" className="num mr-2 shrink-0 font-serif text-lg">
            {subjects.data ? `${shown.length} ${shown.length === 1 ? "result" : "results"}` : ""}
          </p>
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => setParam(chip.key, "")}
              aria-label={`Remove filter ${chip.label}`}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-md border border-line bg-surface px-3 text-sm"
            >
              {chip.label}
              <CloseIcon className="h-4 w-4" />
            </button>
          ))}
          {chips.length > 1 && (
            <button
              type="button"
              onClick={() => {
                setKept(new Set());
                setParams({}, { replace: true });
              }}
              className="min-h-11 shrink-0 whitespace-nowrap px-2 text-sm text-accent hover:underline"
            >
              Clear all filters
            </button>
          )}
        </div>
        {subjects.isPending ? (
          <CatalogSkeleton />
        ) : (
          <QueryBoundary query={subjects}>
            {(all) => {
              if (all.length === 0) {
                return <p className="text-ink-soft">No subjects yet. Start from your syllabus or create a new subject.</p>;
              }
              if (shown.length === 0) {
                return <p className="text-ink-soft">No subjects match. Clear the search or change the filters.</p>;
              }
              // With one or two subjects, two wider columns use the page better than narrow ones.
              const columns = all.length <= 2 ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4";
              return (
                <ul className={`grid gap-4 lg:gap-6 ${columns}`}>
                  {shown.map((subject) => (
                    <CatalogCard key={subject.id} subject={subject} onToggle={(id) => setKept((current) => new Set(current).add(id))} />
                  ))}
                </ul>
              );
            }}
          </QueryBoundary>
        )}
      </Surface>
      <NewSubjectDialog open={creating} onClose={() => setCreating(false)} />
      <SyllabusDialog open={fromSyllabus} onClose={() => setFromSyllabus(false)} />
    </div>
  );
}

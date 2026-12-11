import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CatalogCard } from "../components/CatalogCard";
import { CloseIcon, PlusIcon } from "../components/Icons";
import { Surface } from "../components/Layout";
import { MyRequests } from "../components/MyRequests";
import { PageBand } from "../components/PageBand";
import { RequestDialog } from "../components/RequestDialog";
import { Button, Dialog, QueryBoundary, Row, Skeleton } from "../components/ui";
import { request, type Subject } from "../lib/api";
import { categoryOptions, matchesSubject, NO_CATEGORY, SOURCE_LABEL, STATUS_LABEL, toSource, toStatus } from "../lib/catalog";

const bandSelect =
  "min-h-11 w-full rounded-full border border-line bg-surface px-1.5 text-sm text-ink min-[360px]:px-4 lg:w-auto";

/** White cards, so the placeholders show against the grey results area. */
function CatalogSkeleton() {
  return (
    <div role="status" aria-label="Loading subjects" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
      {[1, 2, 3].map((card) => (
        <div key={card} aria-hidden className="rounded-xl bg-surface">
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
  const navigate = useNavigate();
  // Kept in the address so Back restores the search and filters.
  const [params, setParams] = useSearchParams();
  // Cards just enrolled in or left stay listed until the filters change, so they can be undone.
  const [kept, setKept] = useState<ReadonlySet<number>>(new Set());
  const [requesting, setRequesting] = useState(false);
  // Phones: the three add buttons live behind one "Add" button and the filters behind "Filters" (feature 15).
  const [adding, setAdding] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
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
          <div role="search" aria-label="Filter subjects" className="grid grid-cols-2 items-center gap-2 lg:flex">
            <div className="col-span-2 flex gap-2 lg:contents">
              <input
                type="search"
                aria-label="Search subjects"
                placeholder="Search subjects"
                value={search}
                onChange={(e) => setParam("q", e.target.value)}
                className="min-h-11 w-full min-w-0 rounded-full border border-line bg-surface px-4 text-ink placeholder:text-ink-soft lg:w-80"
              />
              <button
                type="button"
                aria-expanded={filtersOpen}
                aria-controls="subject-filters"
                onClick={() => setFiltersOpen(!filtersOpen)}
                className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-muted px-4 text-sm font-medium sm:hidden"
              >
                Filters{chips.filter((chip) => chip.key !== "q").length > 0 ? ` (${chips.filter((chip) => chip.key !== "q").length})` : ""}
              </button>
            </div>
            <div id="subject-filters" className={`col-span-2 grid-cols-2 gap-2 sm:grid lg:contents ${filtersOpen ? "grid" : "hidden"}`}>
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
          </div>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold [font-stretch:100%] sm:text-3xl md:text-4xl">Subjects</h1>
          <Button variant="secondary" className="sm:hidden" onClick={() => setAdding(true)}>
            <PlusIcon className="h-5 w-5" />
            Add
          </Button>
          <div className="hidden flex-wrap gap-2 sm:flex">
            <Button variant="secondary" onClick={() => navigate("/learn/subjects/new?from=syllabus")}>
              Start from your syllabus
            </Button>
            <Button variant="secondary" onClick={() => navigate("/learn/subjects/new")}>
              New subject
            </Button>
            <Button variant="secondary" onClick={() => setRequesting(true)}>
              Request a subject
            </Button>
          </div>
        </div>
        <Dialog open={adding} onClose={() => setAdding(false)} title="Add a subject">
          <ul className="divide-y divide-line">
            <li>
              <Row flat onClick={() => navigate("/learn/subjects/new?from=syllabus")} title="Start from your syllabus" sub="Upload it; topics are read from it" />
            </li>
            <li>
              <Row flat onClick={() => navigate("/learn/subjects/new")} title="New subject" sub="Type the name and topics yourself" />
            </li>
            <li>
              <Row
                flat
                onClick={() => {
                  setAdding(false);
                  setRequesting(true);
                }}
                title="Request a subject"
                sub="Ask the team to add a premade one"
              />
            </li>
          </ul>
        </Dialog>
      </PageBand>

      <Surface className="min-h-[calc(100dvh-16rem)] !pt-3 lg:!pt-6">
        {/* One scrolling row on phones, so applied filters do not push the first card down. */}
        <div className="mb-3 flex items-center gap-2 overflow-x-auto sm:flex-wrap lg:mb-5">
          <p role="status" className="num mr-2 shrink-0 text-lg font-bold">
            {subjects.data ? `${shown.length} ${shown.length === 1 ? "result" : "results"}` : ""}
          </p>
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => setParam(chip.key, "")}
              aria-label={`Remove filter ${chip.label}`}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-muted px-3 text-sm"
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
        <MyRequests />
      </Surface>
      <RequestDialog kind="subject" open={requesting} onClose={() => setRequesting(false)} />
    </div>
  );
}

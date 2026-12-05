import type { Subject } from "./api";

export type StatusFilter = "all" | "enrolled" | "available";
export type SourceFilter = "all" | "team" | "own";

export const STATUS_LABEL: Record<StatusFilter, string> = { all: "Any status", enrolled: "Enrolled", available: "Not enrolled" };
export const SOURCE_LABEL: Record<SourceFilter, string> = { all: "Added by anyone", team: "Added by team", own: "Added by you" };

export const toStatus = (value: string | null): StatusFilter => (value === "enrolled" || value === "available" ? value : "all");
export const toSource = (value: string | null): SourceFilter => (value === "team" || value === "own" ? value : "all");

function hasStatus(subject: Subject, status: StatusFilter): boolean {
  switch (status) {
    case "all":
      return true;
    case "enrolled":
      return subject.enrolled;
    case "available":
      return !subject.enrolled;
    default: {
      const unreachable: never = status;
      return unreachable;
    }
  }
}

function hasSource(subject: Subject, source: SourceFilter): boolean {
  switch (source) {
    case "all":
      return true;
    case "team":
      return subject.is_builtin;
    case "own":
      return !subject.is_builtin;
    default: {
      const unreachable: never = source;
      return unreachable;
    }
  }
}

/** Filter value for subjects that have no category. */
export const NO_CATEGORY = "__none";

/** Built from the subjects themselves, so a new category appears as soon as one subject uses it. */
export function categoryOptions(subjects: Subject[]): { value: string; label: string }[] {
  const names = [...new Set(subjects.map((subject) => subject.category).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const options = names.map((name) => ({ value: name, label: name }));
  if (names.length > 0 && subjects.some((subject) => !subject.category)) options.push({ value: NO_CATEGORY, label: "No category" });
  return options;
}

/** `category` is a category name, NO_CATEGORY, or empty for any. */
export function matchesSubject(
  subject: Subject,
  search: string,
  status: StatusFilter,
  source: SourceFilter,
  category = "",
): boolean {
  const text = `${subject.code ?? ""} ${subject.name} ${subject.description} ${subject.category}`.toLowerCase();
  const inCategory = !category || (category === NO_CATEGORY ? !subject.category : subject.category === category);
  return text.includes(search.trim().toLowerCase()) && inCategory && hasStatus(subject, status) && hasSource(subject, source);
}

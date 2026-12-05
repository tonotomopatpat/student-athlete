import type { Subject } from "./api";
import { categoryOptions, matchesSubject, NO_CATEGORY, toSource, toStatus } from "./catalog";

const subject = { code: "BIO", name: "General Biology", description: "Cells", category: "Nursing", is_builtin: true, enrolled: false } as Subject;

describe("matchesSubject", () => {
  it("combines the search, status and source filters", () => {
    expect(matchesSubject(subject, "  biology ", "all", "all")).toBe(true);
    expect(matchesSubject(subject, "cells", "available", "team")).toBe(true);
    expect(matchesSubject(subject, "", "enrolled", "all")).toBe(false);
    expect(matchesSubject(subject, "", "all", "own")).toBe(false);
  });

  it("ignores unknown values from the address bar", () => {
    expect(toStatus("nope")).toBe("all");
    expect(toSource(null)).toBe("all");
  });
});

describe("categories", () => {
  const subjects = [subject, { ...subject, category: "" }, { ...subject, category: "Computer Science" }] as Subject[];

  it("offers only the categories in use, plus No category when some lack one", () => {
    expect(categoryOptions(subjects).map((option) => option.label)).toEqual(["Computer Science", "Nursing", "No category"]);
    expect(categoryOptions([{ ...subject, category: "" }])).toEqual([]);
  });

  it("filters by category and finds it by search", () => {
    expect(matchesSubject(subject, "", "all", "all", "Nursing")).toBe(true);
    expect(matchesSubject(subject, "", "all", "all", NO_CATEGORY)).toBe(false);
    expect(matchesSubject(subject, "nurs", "all", "all")).toBe(true);
  });
});

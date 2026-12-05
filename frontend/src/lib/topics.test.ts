import type { SubjectDetail, Topic } from "./api";
import { findSubjectId, moveItem, splitTopics } from "./topics";

const topic = (name: string, mastery: number | null, diagnostic_done: boolean, mastered = false) =>
  ({ name, mastery, diagnostic_done, mastered }) as Topic;

describe("splitTopics", () => {
  const subjects = [
    { topics: [topic("Unseen", null, false), topic("Strong", 0.8, true), topic("Weak", 0.19, true)] },
    { topics: [topic("Prior only", 0.2, false), topic("Done", 0.97, true, true)] },
  ] as SubjectDetail[];

  it("ranks only quizzed, unmastered topics from weakest", () => {
    expect(splitTopics(subjects).weakest.map((t) => t.name)).toEqual(["Weak", "Strong"]);
  });

  it("lists never-quizzed topics separately, with or without a stored estimate", () => {
    expect(splitTopics(subjects).unquizzed.map((t) => t.name)).toEqual(["Unseen", "Prior only"]);
  });
});

describe("findSubjectId", () => {
  const subjects = [
    { id: 1, topics: [{ id: 10, name: "Sets", subject_name: "Math" }] },
    { id: 2, topics: [{ id: 20, name: "Sets", subject_name: "Logic" }] },
  ] as SubjectDetail[];

  it("finds a subject by topic id, or by subject and topic name together", () => {
    expect(findSubjectId(subjects, { topicId: 20 })).toBe(2);
    expect(findSubjectId(subjects, { subjectName: "Math", topicName: "Sets" })).toBe(1);
    expect(findSubjectId(subjects, { topicId: 99 })).toBeUndefined();
  });
});

describe("moveItem", () => {
  it("swaps with the neighbor", () => {
    expect(moveItem([1, 2, 3], 2, -1)).toEqual([1, 3, 2]);
    expect(moveItem([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
  });

  it("leaves the list alone at either end", () => {
    const items = [1, 2, 3];
    expect(moveItem(items, 0, -1)).toBe(items);
    expect(moveItem(items, 2, 1)).toBe(items);
  });
});

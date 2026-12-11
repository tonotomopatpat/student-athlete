import type { Subject, SubjectDetail, Topic } from "./api";
import { averageMastery, shortCode, subjectColor } from "./subjects";

const subject = (name: string, code: string | null = null) => ({ name, code }) as Subject;
const topic = (mastery: number | null, diagnostic_done: boolean) => ({ mastery, diagnostic_done }) as Topic;

describe("subject helpers", () => {
  it("keeps a subject's color by id", () => {
    expect(subjectColor(3)).toBe(subjectColor(11));
    expect(subjectColor(3)).not.toBe(subjectColor(4));
  });

  it("uses the course code, or initials of the main words", () => {
    expect(shortCode(subject("Biology", "BIO101"))).toBe("BIO101");
    expect(shortCode(subject("Biology Basics"))).toBe("BB");
    expect(shortCode(subject("History of the Philippines (Part 1)"))).toBe("HP");
    expect(shortCode(subject("Chemistry"))).toBe("CHE");
  });

  it("averages only quizzed topics", () => {
    const detail = { topics: [topic(0.8, true), topic(0.4, true), topic(0.2, false)] } as SubjectDetail;
    expect(averageMastery(detail)).toBeCloseTo(0.6);
    expect(averageMastery({ topics: [topic(null, false)] } as SubjectDetail)).toBeNull();
  });
});

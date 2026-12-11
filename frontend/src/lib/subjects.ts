import type { Subject, SubjectDetail } from "./api";

// Fixed set of course colors, picked by subject id so a subject keeps its color.
const COURSE_COLORS = ["#1e3a5f", "#0f5e57", "#8a4b0f", "#6b2142", "#3f5a1e", "#24497a", "#5b3a7a", "#3b4252"];

export function subjectColor(id: number): string {
  return COURSE_COLORS[id % COURSE_COLORS.length];
}

export function shortCode(subject: Subject): string {
  if (subject.code) return subject.code;
  const words = subject.name
    .replace(/\(.*?\)/g, "")
    .split(/\s+/)
    .filter((w) => /^\p{L}/u.test(w) && !/^(a|an|and|the|of|in|to|for)$/i.test(w));
  const initials = words.slice(0, 3).map((w) => w[0]).join("");
  return (initials.length > 1 ? initials : subject.name.slice(0, 3)).toUpperCase();
}

export function averageMastery(subject: SubjectDetail): number | null {
  const assessed = subject.topics.filter((topic) => topic.diagnostic_done && topic.mastery !== null);
  if (assessed.length === 0) return null;
  return assessed.reduce((sum, topic) => sum + (topic.mastery ?? 0), 0) / assessed.length;
}

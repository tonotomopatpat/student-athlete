import type { SubjectDetail, Topic } from "./api";

/** Only quizzed topics can be "weak"; a topic never quizzed is unknown, not weak. */
export function splitTopics(subjects: SubjectDetail[]): { weakest: Topic[]; unquizzed: Topic[] } {
  const open = subjects.flatMap((subject) => subject.topics).filter((topic) => !topic.mastered);
  return {
    weakest: open.filter((topic) => topic.diagnostic_done).sort((a, b) => (a.mastery ?? 0) - (b.mastery ?? 0)),
    unquizzed: open.filter((topic) => !topic.diagnostic_done),
  };
}

export type TopicKey = { topicId: number } | { subjectName: string; topicName: string };

/** Schedule and progress entries do not carry a subject id, so find it through the topic. */
export function findSubjectId(subjects: SubjectDetail[], key: TopicKey): number | undefined {
  const matches = (topic: Topic) =>
    "topicId" in key ? topic.id === key.topicId : topic.subject_name === key.subjectName && topic.name === key.topicName;
  return subjects.find((subject) => subject.topics.some(matches))?.id;
}

// Unquizzed topics come first (in course order), then the weakest quizzed one.
export function nextTopic(subject: SubjectDetail): Topic | undefined {
  const open = subject.topics.filter((topic) => !topic.mastered);
  return (
    open.find((topic) => topic.ready && !topic.diagnostic_done) ??
    open.filter((topic) => topic.ready).sort((a, b) => (a.mastery ?? 0) - (b.mastery ?? 0))[0] ??
    open[0]
  );
}

/** A copy of the list with one item moved one place up (-1) or down (1); unchanged at either end. */
export function moveItem<T>(items: T[], index: number, step: -1 | 1): T[] {
  const target = index + step;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return items;
  const moved = [...items];
  [moved[index], moved[target]] = [moved[target], moved[index]];
  return moved;
}

import { useQuery } from "@tanstack/react-query";
import { request, type SubjectDetail } from "../lib/api";
import { findSubjectId, type TopicKey } from "../lib/topics";
import { subjectColor } from "../lib/subjects";

/** Course color for a topic in an enrolled subject; undefined when it cannot be told. */
export function useSubjectColor() {
  const overview = useQuery({ queryKey: ["overview"], queryFn: () => request<SubjectDetail[]>("/overview") });
  return (key: TopicKey): string | undefined => {
    const id = findSubjectId(overview.data ?? [], key);
    return id === undefined ? undefined : subjectColor(id);
  };
}

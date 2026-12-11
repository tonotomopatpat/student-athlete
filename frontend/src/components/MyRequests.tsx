import { useMutation, useQuery } from "@tanstack/react-query";
import { del, request } from "../lib/api";
import { STATUS_LABEL, isWaiting, studentCount, type ContentRequest } from "../lib/requests";
import { Button, errorMessage, useInvalidate, useToast } from "./ui";

/** The student's requests and what the team decided. Hidden until they have one. */
export function MyRequests() {
  const invalidate = useInvalidate();
  const toast = useToast();
  const mine = useQuery({ queryKey: ["requests", "mine"], queryFn: () => request<ContentRequest[]>("/requests/mine") });
  const withdraw = useMutation({
    mutationFn: (id: number) => del(`/requests/${id}/vote`),
    onSuccess: () => invalidate("requests"),
    onError: (caught) => toast(errorMessage(caught), "error"),
  });
  if (!mine.data || mine.data.length === 0) return null;
  return (
    <section aria-labelledby="my-requests" className="mt-10">
      <h2 id="my-requests" className="text-2xl font-extrabold [font-stretch:100%]">
        My requests
      </h2>
      <ul className="mt-3 divide-y divide-line rounded-xl bg-surface px-4 md:px-5">
        {mine.data.map((item) => (
          <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-medium">
                {item.name}
                {item.subject_name && <span className="font-normal text-ink-soft"> in {item.subject_name}</span>}
              </p>
              <p className="num text-sm text-ink-soft">
                {item.kind === "subject" ? "Subject" : "Topic"} · {STATUS_LABEL[item.status]} · {studentCount(item.student_count)} asked
              </p>
              {item.team_note && <p className="mt-1 text-sm">Team note: {item.team_note}</p>}
            </div>
            {isWaiting(item.status) && (
              <Button
                variant="secondary"
                loading={withdraw.isPending && withdraw.variables === item.id}
                onClick={() => withdraw.mutate(item.id)}
              >
                Withdraw
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

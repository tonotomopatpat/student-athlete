import { useMutation, useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import {
  Button,
  EmptyState,
  PageHeader,
  QueryBoundary,
  SectionTitle,
  Segmented,
  SelectInput,
  TextInput,
  errorMessage,
  useInvalidate,
  useToast,
} from "../components/ui";
import { patch, request, type ReportReason, type TeamReport } from "../lib/api";
import { useMe } from "../lib/auth";
import { STATUS_LABEL, studentCount, type ContentRequest, type RequestStatus, type TeamRequests } from "../lib/requests";
import { formatDateTime } from "../lib/time";

const REASON_LABEL: Record<ReportReason, string> = {
  wrong_answer: "Wrong answer",
  unclear: "Unclear",
  not_in_lesson: "Not in lesson",
};

function ReportRow({ report }: { report: TeamReport }) {
  const reasons = (Object.keys(REASON_LABEL) as ReportReason[])
    .filter((reason) => report.reasons[reason] > 0)
    .map((reason) => `${REASON_LABEL[reason]} ${report.reasons[reason]}`)
    .join(" · ");
  return (
    <li className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[5rem_1fr]">
      <p className="num text-3xl font-extrabold leading-none">
        {report.report_count}
        <span className="block text-xs font-normal text-ink-soft">{report.report_count === 1 ? "student" : "students"}</span>
      </p>
      <div className="min-w-0">
        <p className="font-medium">{report.text}</p>
        <p className="text-sm text-ink-soft">
          <Link to={`/learn/topics/${report.topic_id}`} className="underline underline-offset-2">
            {report.subject_name}: {report.topic_name}
          </Link>{" "}
          · <span className="num">last {formatDateTime(report.last_reported_at)}</span>
        </p>
        <p className="num mt-1 text-sm">{reasons}</p>
        {report.notes.length > 0 && (
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer text-ink-soft">
              {report.notes.length} {report.notes.length === 1 ? "note" : "notes"}
            </summary>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {report.notes.map((note, index) => (
                <li key={index}>{note}</li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </li>
  );
}

function Reports() {
  const reports = useQuery({ queryKey: ["team", "reports"], queryFn: () => request<TeamReport[]>("/team/reports") });
  return (
    <section aria-labelledby="reports-title">
      <SectionTitle>
        <span id="reports-title">Reported questions</span>
      </SectionTitle>
      <QueryBoundary query={reports}>
        {(items) =>
          items.length === 0 ? (
            <EmptyState title="No reported questions">Premade questions that students report show up here, most reported first.</EmptyState>
          ) : (
            <ul className="divide-y divide-line rounded-xl bg-surface px-4 md:px-5">
              {items.map((report) => (
                <ReportRow key={report.question_id} report={report} />
              ))}
            </ul>
          )
        }
      </QueryBoundary>
    </section>
  );
}

function RequestRow({ item }: { item: ContentRequest }) {
  const invalidate = useInvalidate();
  const toast = useToast();
  const [status, setStatus] = useState<RequestStatus>(item.status);
  const [note, setNote] = useState(item.team_note);
  const save = useMutation({
    mutationFn: () => patch<ContentRequest>(`/team/requests/${item.id}`, { status, team_note: note }),
    onSuccess: async (saved) => {
      await invalidate("team");
      toast(saved.status === item.status ? "Saved" : `Marked ${STATUS_LABEL[saved.status].toLowerCase()}. Everyone who asked gets an alert.`);
    },
    onError: (caught) => toast(errorMessage(caught), "error"),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };
  const unchanged = status === item.status && note.trim() === item.team_note;
  return (
    <li className="grid gap-x-6 gap-y-2 py-4 sm:grid-cols-[5rem_1fr]">
      <p className="num text-3xl font-extrabold leading-none">
        {item.student_count}
        <span className="block text-xs font-normal text-ink-soft">{item.student_count === 1 ? "student" : "students"}</span>
      </p>
      <form onSubmit={submit} className="min-w-0 space-y-2">
        <p className="font-medium">
          {item.name} <span className="num text-sm font-normal text-ink-soft">· asked since {formatDateTime(item.created_at)}</span>
        </p>
        <div className="grid gap-2 sm:grid-cols-[10rem_1fr_auto] sm:items-end">
          <SelectInput label="Status" value={status} onChange={(event) => setStatus(event.target.value as RequestStatus)}>
            {(Object.keys(STATUS_LABEL) as RequestStatus[]).map((value) => (
              <option key={value} value={value}>
                {STATUS_LABEL[value]}
              </option>
            ))}
          </SelectInput>
          <TextInput label="Note to students (optional)" value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} />
          <Button type="submit" variant="secondary" loading={save.isPending} disabled={unchanged}>
            Save
          </Button>
        </div>
      </form>
    </li>
  );
}

const FILTERS = [
  { value: "open", label: "Open" },
  { value: "planned", label: "Planned" },
  { value: "added", label: "Added" },
  { value: "declined", label: "Declined" },
] as const satisfies readonly { value: RequestStatus; label: string }[];

function Requests() {
  const [status, setStatus] = useState<RequestStatus>("open");
  const requests = useQuery({
    queryKey: ["team", "requests", status],
    queryFn: () => request<TeamRequests>(`/team/requests?status=${status}`),
  });
  return (
    <section aria-labelledby="requests-title" className="space-y-4">
      <SectionTitle>
        <span id="requests-title">Requested subjects and topics</span>
      </SectionTitle>
      <Segmented label="Request status" options={FILTERS} value={status} onChange={setStatus} />
      <QueryBoundary query={requests}>
        {(data) =>
          data.subjects.length === 0 && data.topics.length === 0 ? (
            <EmptyState title={`No ${STATUS_LABEL[status].toLowerCase()} requests`}>
              Students ask for premade subjects and topics from the Subjects page. Most asked come first.
            </EmptyState>
          ) : (
            <div className="space-y-8">
              {data.subjects.length > 0 && (
                <div>
                  <h3 className="text-xl font-bold">Subjects</h3>
                  <ul className="mt-2 divide-y divide-line rounded-xl bg-surface px-4 md:px-5">
                    {data.subjects.map((item) => (
                      <RequestRow key={`${item.id}-${item.updated_at}`} item={item} />
                    ))}
                  </ul>
                </div>
              )}
              {data.topics.map((group) => (
                <div key={group.subject_id}>
                  <h3 className="text-xl font-bold">
                    Topics in{" "}
                    <Link to={`/learn/subjects/${group.subject_id}`} className="underline underline-offset-2">
                      {group.subject_name}
                    </Link>{" "}
                    <span className="num text-base font-normal text-ink-soft">· {studentCount(group.student_count)}</span>
                  </h3>
                  <ul className="mt-2 divide-y divide-line rounded-xl bg-surface px-4 md:px-5">
                    {group.requests.map((item) => (
                      <RequestRow key={`${item.id}-${item.updated_at}`} item={item} />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )
        }
      </QueryBoundary>
    </section>
  );
}

type Job = "reports" | "requests";
const JOBS: { value: Job; label: string }[] = [
  { value: "reports", label: "Reports" },
  { value: "requests", label: "Requests" },
];
const toJob = (value: string | null): Job => (value === "requests" ? "requests" : "reports");

function JobView({ job }: { job: Job }) {
  switch (job) {
    case "reports":
      return <Reports />;
    case "requests":
      return <Requests />;
    default: {
      const unknown: never = job;
      return unknown;
    }
  }
}

/** For the developers only. The backend refuses everyone else; this redirect just keeps students off an empty page. */
export function TeamPage() {
  const me = useMe();
  // Kept in the address, so a reload or Back stays on the same job.
  const [params, setParams] = useSearchParams();
  const job = toJob(params.get("show"));
  if (!me.data?.is_team) return <Navigate to="/today" replace />;
  return (
    <div className="space-y-6">
      <PageHeader title="Team" />
      <Segmented label="Team job" options={JOBS} value={job} onChange={(next) => setParams({ show: next }, { replace: true })} />
      <JobView job={job} />
    </div>
  );
}

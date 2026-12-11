import { useMutation, useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { AnnouncementBody } from "../components/AnnouncementBody";
import {
  Button,
  Dialog,
  EmptyState,
  PageHeader,
  QueryBoundary,
  SectionTitle,
  Segmented,
  SelectInput,
  TextArea,
  TextInput,
  errorMessage,
  useInvalidate,
  useToast,
} from "../components/ui";
import type { Announcement } from "../lib/announcements";
import { del, patch, post, request, type ReportReason, type TeamReport } from "../lib/api";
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

interface AnnouncementDraft {
  title: string;
  body: string;
  link: string;
}

const draftOf = (item?: Announcement): AnnouncementDraft => ({ title: item?.title ?? "", body: item?.body ?? "", link: item?.link ?? "" });

function AnnouncementFields({ draft, onChange }: { draft: AnnouncementDraft; onChange: (next: AnnouncementDraft) => void }) {
  return (
    <>
      <TextInput label="Title" required maxLength={160} value={draft.title} onChange={(e) => onChange({ ...draft, title: e.target.value })} />
      <TextArea label="Text (optional)" maxLength={2000} value={draft.body} onChange={(e) => onChange({ ...draft, body: e.target.value })} />
      <TextInput
        label="Link (optional)"
        hint="Must start with https://"
        type="url"
        pattern="https://.+"
        maxLength={500}
        value={draft.link}
        onChange={(e) => onChange({ ...draft, link: e.target.value })}
      />
    </>
  );
}

function NewAnnouncement() {
  const invalidate = useInvalidate();
  const toast = useToast();
  const [draft, setDraft] = useState(draftOf());
  const [notify, setNotify] = useState(false);
  const save = useMutation({
    mutationFn: () => post<Announcement>("/team/announcements", { ...draft, notify }),
    onSuccess: async () => {
      await invalidate("announcements", "notifications");
      toast(notify ? "Posted and sent to everyone's Alerts" : "Posted");
      setDraft(draftOf());
      setNotify(false);
    },
    onError: (caught) => toast(errorMessage(caught), "error"),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };
  return (
    <form onSubmit={submit} className="max-w-2xl space-y-3 rounded-xl bg-surface p-4 md:p-5">
      <h3 className="text-lg font-bold">Post an announcement</h3>
      <AnnouncementFields draft={draft} onChange={setDraft} />
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="size-5 accent-accent-fill" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
        Also send to everyone's Alerts
      </label>
      <Button type="submit" loading={save.isPending} disabled={!draft.title.trim()}>
        Post
      </Button>
    </form>
  );
}

function AnnouncementRow({ item }: { item: Announcement }) {
  const invalidate = useInvalidate();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [draft, setDraft] = useState(draftOf(item));
  const save = useMutation({
    mutationFn: () =>
      patch<Announcement>(`/team/announcements/${item.id}`, {
        title: draft.title,
        body: draft.body,
        ...(draft.link.trim() ? { link: draft.link } : { clear_link: true }),
      }),
    onSuccess: async () => {
      await invalidate("announcements");
      toast("Saved");
      setEditing(false);
    },
    onError: (caught) => toast(errorMessage(caught), "error"),
  });
  const remove = useMutation({
    mutationFn: () => del(`/team/announcements/${item.id}`),
    onSuccess: async () => {
      setConfirming(false);
      await invalidate("announcements", "notifications");
      toast("Deleted");
    },
    onError: (caught) => toast(errorMessage(caught), "error"),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };
  return (
    <li className="py-4">
      {editing ? (
        <form onSubmit={submit} className="max-w-2xl space-y-3">
          <AnnouncementFields draft={draft} onChange={setDraft} />
          <div className="flex gap-2">
            <Button type="submit" loading={save.isPending} disabled={!draft.title.trim()}>
              Save
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setDraft(draftOf(item));
                setEditing(false);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="break-words font-bold">{item.title}</p>
            <p className="num text-sm text-ink-soft">Posted {formatDateTime(item.created_at)}</p>
            <AnnouncementBody item={item} />
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(true)}>
              Delete
            </Button>
          </div>
        </div>
      )}
      <Dialog open={confirming} onClose={() => setConfirming(false)} title="Delete this announcement?">
        <p>It disappears from News and Today, and its alerts are removed. It cannot be undone.</p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setConfirming(false)}>
            Keep it
          </Button>
          <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>
            Delete
          </Button>
        </div>
      </Dialog>
    </li>
  );
}

function Announcements() {
  const list = useQuery({ queryKey: ["announcements"], queryFn: () => request<Announcement[]>("/announcements") });
  return (
    <section aria-labelledby="announcements-title" className="space-y-4">
      <SectionTitle>
        <span id="announcements-title">Announcements</span>
      </SectionTitle>
      <NewAnnouncement />
      <QueryBoundary query={list}>
        {(items) =>
          items.length > 0 && (
            <ul className="divide-y divide-line rounded-xl bg-surface px-4 md:px-5">
              {items.map((item) => (
                <AnnouncementRow key={`${item.id}-${item.updated_at}`} item={item} />
              ))}
            </ul>
          )
        }
      </QueryBoundary>
    </section>
  );
}

type Job = "reports" | "requests" | "announcements";
const JOBS: { value: Job; label: string }[] = [
  { value: "reports", label: "Reports" },
  { value: "requests", label: "Requests" },
  { value: "announcements", label: "Announcements" },
];
const toJob = (value: string | null): Job => (value === "requests" || value === "announcements" ? value : "reports");

function JobView({ job }: { job: Job }) {
  switch (job) {
    case "reports":
      return <Reports />;
    case "requests":
      return <Requests />;
    case "announcements":
      return <Announcements />;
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

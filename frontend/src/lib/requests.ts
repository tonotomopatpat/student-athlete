export type RequestKind = "subject" | "topic";
export type RequestStatus = "open" | "planned" | "added" | "declined";

/** A request for a premade subject or topic, with how many students asked (never who). */
export interface ContentRequest {
  id: number;
  kind: RequestKind;
  name: string;
  subject_id: number | null;
  subject_name: string | null;
  status: RequestStatus;
  team_note: string;
  student_count: number;
  created_at: string;
  updated_at: string;
}

export interface RequestSuggestion {
  id: number;
  name: string;
  status: RequestStatus;
  student_count: number;
  mine: boolean;
}

export interface TeamRequests {
  subjects: ContentRequest[];
  topics: { subject_id: number; subject_name: string; student_count: number; requests: ContentRequest[] }[];
}

export const STATUS_LABEL: Record<RequestStatus, string> = {
  open: "Open",
  planned: "Planned",
  added: "Added",
  declined: "Declined",
};

/** Still waiting for the team, so the student can withdraw and it counts toward their limit of 10. */
export const isWaiting = (status: RequestStatus) => status === "open" || status === "planned";

export const studentCount = (count: number) => `${count} ${count === 1 ? "student" : "students"}`;

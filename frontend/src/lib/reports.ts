import { del, post, type ReportReason, type ReportResult } from "./api";

export const REPORT_REASON_LABEL: Record<ReportReason, string> = {
  wrong_answer: "The answer is wrong",
  unclear: "The question is unclear",
  not_in_lesson: "It is not in my lesson",
};

/** Query keys that change when a report is sent or undone. Quiz questions are left alone so results stay on screen. */
export const REPORT_REFRESH = ["topic", "subject", "overview", "progress", "recommendation", "reported-questions"];

export const sendReport = (questionId: number, reason: ReportReason, note: string) =>
  post<ReportResult>(`/questions/${questionId}/report`, { reason, note });

export const undoReport = (questionId: number) => del<ReportResult>(`/questions/${questionId}/report`);

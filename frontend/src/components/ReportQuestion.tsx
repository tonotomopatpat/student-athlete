import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import type { ReportReason, ReportResult } from "../lib/api";
import { REPORT_REASON_LABEL, REPORT_REFRESH, sendReport, undoReport } from "../lib/reports";
import { Button, FormError, TextArea, errorMessage, useInvalidate } from "./ui";

interface Props {
  questionId: number;
  questionText: string;
  onChange: (result: ReportResult, reported: boolean) => void;
}

export function ReportQuestion({ questionId, questionText, onChange }: Props) {
  const invalidate = useInvalidate();
  const [open, setOpen] = useState(false);
  const [reported, setReported] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");

  const applied = (result: ReportResult, nowReported: boolean) => {
    setReported(nowReported);
    setOpen(false);
    onChange(result, nowReported);
    void invalidate(...REPORT_REFRESH);
  };
  const send = useMutation({
    mutationFn: (chosen: ReportReason) => sendReport(questionId, chosen, note),
    onSuccess: (result) => applied(result, true),
  });
  const undo = useMutation({
    mutationFn: () => undoReport(questionId),
    onSuccess: (result) => applied(result, false),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (reason) send.mutate(reason);
  };

  if (reported) {
    return (
      <div>
        <div className="flex flex-wrap items-center gap-x-4">
          <p role="status">Reported. You won't be asked this again.</p>
          <Button variant="ghost" className="!px-0" loading={undo.isPending} onClick={() => undo.mutate()}>
            Undo
          </Button>
        </div>
        <FormError message={undo.error ? errorMessage(undo.error) : null} />
      </div>
    );
  }
  if (!open) {
    return (
      <Button variant="ghost" className="!px-0" aria-label={`Report question: ${questionText}`} onClick={() => setOpen(true)}>
        Report
      </Button>
    );
  }
  return (
    <form onSubmit={submit} className="mt-3 max-w-xl space-y-3 border-t border-line pt-3">
      <fieldset>
        <legend className="font-medium">What is wrong with this question?</legend>
        {(Object.entries(REPORT_REASON_LABEL) as [ReportReason, string][]).map(([value, label]) => (
          <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3">
            <input
              type="radio"
              name={`report-${questionId}`}
              className="size-5 accent-ink"
              checked={reason === value}
              onChange={() => setReason(value)}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <TextArea label="Note (optional)" maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
      <FormError message={send.error ? errorMessage(send.error) : null} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={send.isPending} disabled={!reason}>
          Send report
        </Button>
        <Button variant="secondary" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

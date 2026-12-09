import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { del, post, type Subject } from "../lib/api";
import { shortCode, subjectColor } from "./CourseCard";
import { BookIcon, CheckIcon } from "./Icons";
import { Button, buttonClass, errorMessage, useInvalidate, useToast } from "./ui";

const cardLink = "inline-flex min-h-11 items-center text-sm font-medium text-accent hover:underline";

export function subjectKind(subject: Subject): string {
  if (subject.is_sample) return "Sample subject";
  return subject.is_builtin ? "Built-in subject" : "Your subject";
}

export function CatalogCard({
  subject,
  heading: Heading = "h2",
  onToggle,
}: {
  subject: Subject;
  heading?: "h2" | "h3";
  /** Called as enrollment starts to change, so a filtered list can keep the card in place. */
  onToggle?: (subjectId: number) => void;
}) {
  const invalidate = useInvalidate();
  const toast = useToast();
  const openLink = useRef<HTMLAnchorElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  const refresh = () => invalidate("subjects", "overview", "subject", "recommendation");
  const enroll = useMutation({
    mutationFn: () => post(`/subjects/${subject.id}/enroll`),
    onMutate: () => onToggle?.(subject.id),
    onSuccess: () => {
      toast(`Enrolled in ${subject.name}`);
      return refresh();
    },
    onError: (caught) => toast(errorMessage(caught), "error"),
  });
  const leave = useMutation({
    mutationFn: () => del(`/subjects/${subject.id}/enroll`),
    onMutate: () => onToggle?.(subject.id),
    onSuccess: () => {
      enroll.reset();
      toast(`Left ${subject.name}. Your progress is kept.`);
      return refresh();
    },
    onError: (caught) => toast(errorMessage(caught), "error"),
  });
  const justLeft = leave.isSuccess && !subject.enrolled;
  // The button that was pressed disappears on success, so move focus to what replaced it.
  useEffect(() => {
    if (enroll.isSuccess && subject.enrolled) openLink.current?.focus();
  }, [enroll.isSuccess, subject.enrolled]);
  useEffect(() => {
    if (justLeft) undoButton.current?.focus();
  }, [justLeft]);

  const to = `/learn/subjects/${subject.id}`;
  const describedBy = `catalog-${subject.id}`;
  const needsTopics = subject.topic_count === 0 && !subject.is_builtin;
  return (
    <li className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface">
      <Link
        to={to}
        aria-hidden
        tabIndex={-1}
        className="flex h-12 items-end px-4 pb-2 font-display text-xl font-semibold text-white sm:h-20 sm:pb-3 sm:text-3xl"
        style={{ backgroundColor: subjectColor(subject.id) }}
      >
        <span className="truncate">{shortCode(subject)}</span>
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <Heading id={describedBy} className="font-display text-xl leading-snug">
          <Link to={to} className="text-accent hover:underline">
            {subject.name}
          </Link>
        </Heading>
        <p className="flex items-center gap-2 text-sm text-ink-soft">
          <BookIcon className="h-4 w-4 shrink-0" />
          {subject.category || "No category"}
          {!subject.is_builtin && " · Your subject"}
        </p>
        <p className="flex items-center gap-2 text-sm text-ink-soft">
          <CheckIcon className="h-4 w-4 shrink-0" />
          {subject.enrolled ? "Enrolled" : "Open to enroll"}
        </p>
        {subject.description && <p className="line-clamp-3 text-sm">{subject.description}</p>}
      </div>
      <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line px-4 py-2">
        <p className="num text-sm text-ink-soft">
          {subject.topic_count} {subject.topic_count === 1 ? "topic" : "topics"}
        </p>
        {subject.enrolled ? (
          <div className="flex items-center gap-2">
            <Link ref={openLink} to={to} aria-describedby={describedBy} className={cardLink}>
              {needsTopics ? "Add topics" : "Open subject"}
            </Link>
            {subject.is_builtin && (
              // Grey, so it does not read as a twin of the link beside it.
              <button
                type="button"
                className="min-h-11 px-2 text-sm text-ink-soft hover:text-ink hover:underline disabled:opacity-50"
                disabled={leave.isPending}
                aria-describedby={describedBy}
                onClick={() => leave.mutate()}
              >
                Leave
              </button>
            )}
          </div>
        ) : justLeft ? (
          <div className="flex items-center gap-3">
            <span className="text-sm text-ink-soft">You left</span>
            <button
              ref={undoButton}
              type="button"
              className={buttonClass("secondary")}
              disabled={enroll.isPending}
              aria-describedby={describedBy}
              onClick={() => enroll.mutate()}
            >
              Undo
            </button>
          </div>
        ) : (
          <Button loading={enroll.isPending} aria-describedby={describedBy} onClick={() => enroll.mutate()}>
            Enroll
          </Button>
        )}
      </div>
    </li>
  );
}

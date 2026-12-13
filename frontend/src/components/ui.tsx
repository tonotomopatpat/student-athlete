import { useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { Link } from "react-router-dom";
import { ApiError } from "../lib/api";
import { CloseIcon } from "./Icons";

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return "Something went wrong. Please try again.";
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const buttonBase =
  "inline-flex min-h-11 items-center whitespace-nowrap justify-center gap-2 rounded-full px-4 py-2 text-base font-medium transition-[color,background-color,border-color,scale] active:scale-[0.97] disabled:opacity-50 disabled:active:scale-100";
const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-accent-fill text-on-accent hover:bg-accent-fill-hover",
  secondary: "border border-line bg-surface text-ink hover:bg-muted",
  ghost: "text-accent hover:underline",
  danger: "border border-danger text-danger hover:bg-danger-soft",
};

export function buttonClass(variant: ButtonVariant = "primary", extra = ""): string {
  return `${buttonBase} ${buttonVariants[variant]} ${extra}`;
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
}

export function Button({ variant = "primary", loading = false, className = "", children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      type={rest.type ?? "button"}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, className)}
    >
      {loading ? "Working…" : children}
    </button>
  );
}

export function LinkButton({
  to,
  variant = "primary",
  className = "",
  children,
}: {
  to: string;
  variant?: ButtonVariant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link to={to} className={buttonClass(variant, className)}>
      {children}
    </Link>
  );
}

const controlClass =
  "w-full min-h-11 rounded-lg border border-line bg-muted px-3 py-2 text-base text-ink placeholder:text-ink-soft disabled:opacity-60";

interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  children: (props: { id: string; describedBy: string | undefined; invalid: boolean }) => ReactNode;
}

export function Field({ label, hint, error, children }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="label block">
        {label}
      </label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {hint && (
        <p id={hintId} className="text-sm text-ink-soft">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextInput({
  label,
  hint,
  error,
  ...rest
}: { label: string; hint?: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field label={label} hint={hint} error={error}>
      {({ id, describedBy, invalid }) => (
        <input {...rest} id={id} aria-describedby={describedBy} aria-invalid={invalid || undefined} className={controlClass} />
      )}
    </Field>
  );
}

export function TextArea({
  label,
  hint,
  error,
  ...rest
}: { label: string; hint?: string; error?: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Field label={label} hint={hint} error={error}>
      {({ id, describedBy, invalid }) => (
        <textarea
          {...rest}
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={`${controlClass} min-h-28`}
        />
      )}
    </Field>
  );
}

export function SelectInput({
  label,
  hint,
  error,
  children,
  ...rest
}: { label: string; hint?: string; error?: string } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Field label={label} hint={hint} error={error}>
      {({ id, describedBy, invalid }) => (
        <select {...rest} id={id} aria-describedby={describedBy} aria-invalid={invalid || undefined} className={controlClass}>
          {children}
        </select>
      )}
    </Field>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 font-medium text-danger">
      {message}
    </p>
  );
}

export function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // showModal focuses the close button first; put the cursor in the first field instead, when there is one.
      dialog.querySelector<HTMLElement>("input:not([type=hidden]):not(:disabled), textarea:not(:disabled), select:not(:disabled)")?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className="m-auto w-[min(32rem,calc(100vw-1.5rem))] max-h-[92dvh] overflow-y-auto rounded-xl bg-surface p-0 text-ink"
    >
      {open && (
        <div className="space-y-4 p-5">
          <div className="flex items-start justify-between gap-4">
            <h2 id={titleId} className="text-xl font-bold">
              {title}
            </h2>
            <button type="button" onClick={onClose} className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-muted" aria-label="Close dialog">
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

interface ToastItem {
  id: number;
  message: string;
  tone: "ok" | "error";
}

const ToastContext = createContext<(message: string, tone?: "ok" | "error") => void>(() => undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);
  const push = useCallback((message: string, tone: "ok" | "error" = "ok") => {
    const id = ++counter.current;
    setItems((current) => [...current, { id, message, tone }]);
    window.setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), 5000);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-3 lg:bottom-6">
        {items.map((item) => (
          <p
            key={item.id}
            role={item.tone === "error" ? "alert" : "status"}
            className={`toast-motion pointer-events-auto max-w-md rounded-md border px-4 py-2 text-sm font-medium ${
              item.tone === "error" ? "border-danger bg-danger-soft text-danger" : "border-ink bg-ink text-surface"
            }`}
          >
            {item.message}
          </p>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded bg-line/70 ${className}`} />;
}

export function LoadingBlock({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-3 py-2">
      <Skeleton className="h-6 w-1/3" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-20 w-full" />
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="py-4">
      <h3 className="text-base">{title}</h3>
      {children && <p className="mt-2 max-w-prose text-ink-soft">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-md bg-danger-soft px-4 py-4">
      <h3 className="text-base text-danger">That did not load</h3>
      <p className="mt-1 text-ink">{errorMessage(error)}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function QueryBoundary<T>({
  query,
  children,
  loadingLabel,
}: {
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
  loadingLabel?: string;
}) {
  if (query.isPending) return <LoadingBlock label={loadingLabel} />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  return <>{children(query.data)}</>;
}

/** Page head (feature 13): bold title at left, the page's actions at right; `below` holds pills or a short line. */
export function PageHeader({ title, kicker, action, below }: { title: ReactNode; kicker?: string; action?: ReactNode; below?: ReactNode }) {
  return (
    <header className="pb-4 lg:pb-6">
      {/* The page's buttons sit on the title's line, also on phones (feature 15). */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h1 className="min-w-0 text-2xl font-extrabold [font-stretch:100%] sm:text-3xl md:text-4xl">{title}</h1>
        {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
      </div>
      {kicker && <p className="mt-1 text-ink-soft">{kicker}</p>}
      {below && <div className="mt-3">{below}</div>}
    </header>
  );
}

/** A rounded dark tile with an optional heading row. `outlined` marks the one thing to act on (like the selected day). */
export function Tile({
  id,
  title,
  action,
  outlined = false,
  className = "",
  children,
}: {
  id?: string;
  title?: ReactNode;
  action?: ReactNode;
  outlined?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={title ? id : undefined}
      className={`min-w-0 rounded-xl bg-surface p-4 md:p-5 ${outlined ? "outline-2 -outline-offset-2 outline-accent" : ""} ${className}`}
    >
      {title && (
        <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
          <h2 id={id} className="text-lg font-bold [font-stretch:100%]">
            {title}
          </h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Small rounded chip for a time, duration, count or tag. */
export function Pill({ children, soft = false }: { children: ReactNode; soft?: boolean }) {
  return (
    <span
      className={`num inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-muted px-2.5 text-sm font-medium ${
        soft ? "text-ink-soft" : "text-ink"
      }`}
    >
      {children}
    </span>
  );
}

const rowGrid = "grid w-full gap-2 text-left md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-6";
const rowTile = `${rowGrid} rounded-xl bg-surface px-4 py-3.5 md:px-5 md:py-4`;
const rowFlat = `${rowGrid} py-3`;

/**
 * One list row everywhere: icon · bold title · gray line, then pills and an action at right.
 * `to` makes the whole row a link, `onClick` a button; with `action`, the row stays plain so the action can be pressed.
 */
export function Row({
  icon,
  title,
  sub,
  pills,
  action,
  to,
  onClick,
  flat = false,
}: {
  icon?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  pills?: ReactNode;
  action?: ReactNode;
  to?: string;
  onClick?: () => void;
  /** Inside a tile: no own background, a hairline between rows instead. */
  flat?: boolean;
}) {
  const base = flat ? rowFlat : rowTile;
  const body = (
    <>
      <span className="flex min-w-0 items-center gap-3">
        {icon && <span className="shrink-0 [&>svg]:h-5 [&>svg]:w-5 md:[&>svg]:h-6 md:[&>svg]:w-6">{icon}</span>}
        <span className="min-w-0">
          <span className="flex min-w-0 items-center gap-2 truncate text-base font-bold md:text-lg">{title}</span>
          {sub && <span className="block truncate text-sm text-ink-soft">{sub}</span>}
        </span>
      </span>
      {(pills || action) && (
        <span className={`flex flex-wrap items-center gap-2 md:justify-end ${icon ? "pl-8 md:pl-0" : ""}`}>
          {pills}
          {action}
        </span>
      )}
    </>
  );
  if (to && !action) {
    return (
      <Link to={to} className={`${base} ${flat ? "hover:text-accent" : "hover:bg-muted"}`}>
        {body}
      </Link>
    );
  }
  if (onClick && !action) {
    return (
      <button type="button" onClick={onClick} className={`${base} ${flat ? "hover:text-accent" : "hover:bg-muted"}`}>
        {body}
      </button>
    );
  }
  return <div className={base}>{body}</div>;
}

/**
 * A topic (or subject) as one compact row: name and subject on the left, the next step on the right,
 * mastery as a full-width bar underneath on phones and as a middle column on wider screens (feature 15).
 */
export function TopicRow({
  lead,
  title,
  to,
  sub,
  mastery,
  action,
}: {
  lead?: ReactNode;
  title: ReactNode;
  to?: string;
  sub?: ReactNode;
  mastery?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3 md:grid-cols-[minmax(0,1fr)_minmax(12rem,18rem)_7.5rem] md:gap-x-6">
      <div className="flex min-w-0 items-center gap-2">
        {lead}
        <div className="min-w-0">
          <p className="truncate font-bold md:text-lg">
            {to ? (
              <Link to={to} className="hover:underline">
                {title}
              </Link>
            ) : (
              title
            )}
          </p>
          {sub && <p className="truncate text-sm text-ink-soft">{sub}</p>}
        </div>
      </div>
      {mastery && <div className="col-span-2 row-start-2 md:col-span-1 md:col-start-2 md:row-start-1">{mastery}</div>}
      {action && <div className="col-start-2 row-start-1 flex justify-end md:col-start-3">{action}</div>}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-lg">{children}</h2>
      {action}
    </div>
  );
}

/** Passes a subject color to the `subject-fill` and `subject-ink` classes, which lighten it in dark mode. */
export function subjectVar(color: string | undefined): CSSProperties | undefined {
  return color ? ({ "--subject": color } as CSSProperties) : undefined;
}

export function Mastery({ value, label, color }: { value: number | null; label?: string; color?: string }) {
  const percent = value === null ? 0 : Math.round(value * 100);
  const mastered = value !== null && value >= 0.95;
  const text = value === null ? "Not assessed" : mastered ? "Mastered" : `${percent}%`;
  return (
    <div className="flex items-center gap-3">
      <div
        role="meter"
        aria-label={label ?? "Mastery"}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={mastered ? `${percent}%, mastered` : text}
        className="relative h-2 min-w-24 flex-1 rounded-full bg-muted"
      >
        <div
          className={`h-full rounded-full ${mastered ? "bg-ok" : color ? "subject-fill" : "bg-ink"}`}
          style={{ width: `${percent}%`, ...(mastered ? undefined : subjectVar(color)) }}
        />
        <div className="absolute inset-y-[-3px] left-[95%] w-px bg-ink-soft" title="Mastery threshold (95%)" />
      </div>
      <span className="num w-24 shrink-0 text-right text-sm font-medium">{text}</span>
    </div>
  );
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-full bg-muted p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`num min-h-9 rounded-full px-3 text-sm font-medium sm:px-4 ${
            value === option.value ? "bg-accent-fill text-on-accent" : "text-ink-soft hover:text-ink"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Chip({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "go" | "warn" | "done" }) {
  const tones = {
    plain: "bg-muted text-ink-soft",
    go: "bg-accent-soft text-accent",
    warn: "bg-danger-soft text-danger",
    done: "bg-ok-soft text-ok",
  };
  return (
    <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function useInvalidate() {
  const client = useQueryClient();
  return useMemo(
    () => (...keys: string[]) => Promise.all(keys.map((key) => client.invalidateQueries({ queryKey: [key] }))),
    [client],
  );
}

export const ACTIVITY_LABEL: Record<string, string> = {
  review_material: "Review",
  practice: "Practice",
  quiz: "Quiz",
  revisit: "Revisit",
};

export const ACTIVITY_HELP: Record<string, string> = {
  review_material: "Read your materials for this topic.",
  practice: "A short set of questions with explanations.",
  quiz: "A longer check of what you know.",
  revisit: "Re-read your materials, then answer a few questions.",
};

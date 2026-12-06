import type { ReactNode } from "react";

/** The content area under a page header. */
export function Surface({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}

/** White box with a titled header. `flush` suits lists that draw their own row spacing. */
export function Panel({
  id,
  title,
  action,
  flush = false,
  className = "",
  children,
}: {
  id: string;
  title: string;
  action?: ReactNode;
  flush?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={`min-w-0 rounded-lg border border-line bg-surface ${className}`}>
      <div className="flex min-h-12 items-center justify-between gap-3 border-b border-line px-4">
        <h2 id={id} className="text-lg">
          {title}
        </h2>
        {action}
      </div>
      <div className={flush ? "px-4" : "p-4"}>{children}</div>
    </section>
  );
}

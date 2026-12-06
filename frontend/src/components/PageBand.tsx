import type { ReactNode } from "react";

/** Opens a page: the title block sits on the page ground, with optional filters under it. */
export function PageBand({ children, filters, compact = false }: { children: ReactNode; filters?: ReactNode; compact?: boolean }) {
  return (
    <div className={compact ? "pb-4 lg:pb-6" : "pb-5 lg:pb-8 lg:pt-2"}>
      {children}
      {filters && <div className="mt-4 lg:mt-6">{filters}</div>}
    </div>
  );
}

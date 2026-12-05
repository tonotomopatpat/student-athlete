import type { ReactNode } from "react";

/** Button style for secondary actions sitting on the band. */
export const onBand = "border-white/60 text-white hover:bg-white/10";

/** Full-width navy band that opens a page. */
export function PageBand({ children, filters, compact = false }: { children: ReactNode; filters?: ReactNode; compact?: boolean }) {
  return (
    <div className="-mx-4 -mt-6 bg-band text-white lg:-mx-12 lg:-mt-8 [&_:focus-visible]:outline-white">
      <div className={`px-4 py-3 lg:px-12 ${compact ? "lg:py-7" : "lg:py-12"}`}>{children}</div>
      {filters && <div className="border-t border-white/15 px-4 py-3 lg:px-12 lg:py-0">{filters}</div>}
    </div>
  );
}

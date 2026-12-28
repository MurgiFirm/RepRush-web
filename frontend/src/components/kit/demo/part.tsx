/** One titled, dashed box on the kit page, as the design's component sheet draws them. */
import type { ReactNode } from 'react';

export function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <h2 className="t-d3">{title}</h2>
      <div className="flex flex-col gap-4 break-words rounded-card border-2 border-dashed border-line p-4">{children}</div>
    </section>
  );
}

import { useId } from 'react';
import { cn } from '../lib/cn.js';

/** Consistent hero band for inner pages. */
export default function PageHeader({ eyebrow, title, description, className }) {
  const headingId = useId();

  return (
    <section className={cn('relative overflow-hidden border-b border-slate-200/80 bg-white', className)} aria-labelledby={headingId}>
      <div className="container-page relative animate-rise py-9 sm:py-12">
        {eyebrow && (
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">{eyebrow}</p>
        )}
        <h1 id={headingId} className="mt-1.5 max-w-4xl text-2xl font-extrabold sm:text-3xl">{title}</h1>
        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500 sm:text-base">{description}</p>
        )}
      </div>
    </section>
  );
}

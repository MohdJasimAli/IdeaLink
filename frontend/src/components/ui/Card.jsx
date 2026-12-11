import { cn } from '../../lib/cn.js';

const TONES = {
  light: 'bg-white ring-slate-200/80',
  dark: 'bg-slate-900 text-white ring-slate-800',
  indigo: 'bg-blue-50/60 ring-blue-200/80',
  blue: 'bg-blue-50/60 ring-blue-200/80',
  muted: 'bg-slate-50 ring-slate-200/80',
};

export default function Card({
  as: Tag = 'div',
  interactive = false,
  padded = true,
  tone = 'light',
  className,
  children,
  ...props
}) {
  const isActionable = Tag === 'a' || Tag === 'button' || typeof Tag === 'function';

  return (
    <Tag
      className={cn(
        'rounded-2xl shadow-card ring-1 transition duration-200',
        TONES[tone] ?? TONES.light,
        padded && 'p-5 sm:p-6',
        interactive && 'card-hover focus-within:ring-2 focus-within:ring-blue-600 motion-reduce:transform-none',
        interactive && isActionable && 'cursor-pointer',
        className
      )}
      {...props}
    >
      {children}
    </Tag>
  );
}

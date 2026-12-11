import { cn } from '../../lib/cn.js';

const SIZES = {
  xs: 'size-6 text-[10px]',
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-12 text-base',
  xl: 'size-16 text-xl',
  '2xl': 'size-20 text-2xl',
};

function getInitials(name) {
  return String(name || '?')
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export default function Avatar({ name, src, size = 'md', className }) {
  const s = SIZES[size] ?? SIZES.md;

  if (src) {
    return (
      <img
        src={src}
        alt={name || 'User avatar'}
        className={cn(s, 'shrink-0 rounded-full object-cover ring-1 ring-slate-200', className)}
        loading="lazy"
      />
    );
  }

  return (
    <span
      aria-label={name || 'User'}
      className={cn(
        s,
        'inline-flex shrink-0 items-center justify-center rounded-full bg-slate-900 font-display font-bold text-white ring-1 ring-slate-900/10',
        className
      )}
    >
      {getInitials(name)}
    </span>
  );
}

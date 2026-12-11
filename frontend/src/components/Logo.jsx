import { Link } from 'react-router-dom';
import { cn } from '../lib/cn.js';

const SIZES = {
  sm: { mark: 'size-8 rounded-lg', word: 'text-sm', sub: 'text-[10px]' },
  md: { mark: 'size-9 rounded-xl', word: 'text-base', sub: 'text-[10px]' },
  lg: { mark: 'size-11 rounded-xl', word: 'text-lg', sub: 'text-[11px]' },
  xl: { mark: 'size-14 rounded-2xl', word: 'text-xl', sub: 'text-xs' },
};

export function LogoMark({ size = 'md', imageSrc, className }) {
  const s = SIZES[size] ?? SIZES.md;

  if (imageSrc) {
    return (
      <img
        src={imageSrc}
        alt="IdeaLink logo"
        width="64"
        height="64"
        className={cn(s.mark, 'shrink-0 object-cover', className)}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 64 64"
      role="img"
      aria-label="IdeaLink logo"
      className={cn(s.mark, 'shrink-0 shadow-sm', className)}
    >
      <rect width="64" height="64" rx="16" fill="#2563eb" />
      <circle cx="22" cy="24" r="6" fill="none" stroke="#fff" strokeWidth="4.2" />
      <circle cx="42" cy="40" r="6" fill="none" stroke="#fff" strokeWidth="4.2" />
      <path d="M27 27.5 37 36.5" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" />
      <circle cx="43" cy="21" r="3.5" fill="#93c5fd" />
    </svg>
  );
}

export default function Logo({
  size = 'md',
  title = 'IdeaLink',
  subtitle = null,
  to = '/',
  tone = 'dark',
  imageSrc,
  className,
}) {
  const s = SIZES[size] ?? SIZES.md;
  const body = (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark size={size} imageSrc={imageSrc} />
      {(title || subtitle) && (
        <span className="leading-tight">
          {title && (
            <span className={cn('block font-display font-extrabold tracking-tight', s.word, tone === 'light' ? 'text-white' : 'text-slate-900')}>
              {title}
            </span>
          )}
          {subtitle && (
            <span className={cn('block font-medium tracking-wide', s.sub, tone === 'light' ? 'text-slate-400' : 'text-slate-500')}>
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );

  if (!to) return body;
  return (
    <Link to={to} aria-label={`${title} — home`} className="inline-flex rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
      {body}
    </Link>
  );
}

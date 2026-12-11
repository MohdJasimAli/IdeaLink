import { forwardRef } from 'react';
import { cn } from '../../lib/cn.js';
import Spinner from './Spinner.jsx';

const VARIANTS = {
  primary:
    'bg-blue-600 text-white shadow-sm hover:bg-blue-700 active:bg-blue-800',
  secondary:
    'bg-white text-slate-800 ring-1 ring-inset ring-slate-200 hover:bg-slate-50 hover:ring-slate-300',
  outline:
    'text-blue-600 ring-1 ring-inset ring-blue-600/40 hover:bg-blue-50',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  danger: 'bg-rose-600 text-white hover:bg-rose-700',
};

const SIZES = {
  sm: 'min-h-9 px-3.5 text-xs sm:text-sm',
  md: 'min-h-10 px-4.5 text-sm',
  lg: 'min-h-11 px-6 text-sm sm:text-base',
};

export function buttonStyles({ variant = 'primary', size = 'md', className } = {}) {
  return cn(
    'inline-flex touch-manipulation items-center justify-center gap-2 rounded-xl font-semibold transition duration-150 motion-safe:active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-55',
    VARIANTS[variant] ?? VARIANTS.primary,
    SIZES[size] ?? SIZES.md,
    className
  );
}

const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', isLoading = false, className, children, type = 'button', disabled, ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={buttonStyles({ variant, size, className })}
      disabled={isLoading || disabled}
      aria-busy={isLoading || undefined}
      {...props}
    >
      {isLoading && (
        <span aria-hidden="true">
          <Spinner size="sm" className="border-current/30 border-t-transparent" />
        </span>
      )}
      {children}
    </button>
  );
});

export default Button;

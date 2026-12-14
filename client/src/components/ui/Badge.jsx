import { cn } from '../../utils/cn';

const TONE_CLASSES = {
  slate: 'bg-slate-100 text-slate-700 ring-slate-200/80',
  sky: 'bg-sky-50 text-sky-700 ring-sky-200/80',
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-200/80',
  violet: 'bg-violet-50 text-violet-700 ring-violet-200/80',
  purple: 'bg-purple-50 text-purple-700 ring-purple-200/80',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200/80',
  orange: 'bg-orange-50 text-orange-700 ring-orange-200/80',
  blue: 'bg-blue-50 text-blue-700 ring-blue-200/80',
  teal: 'bg-teal-50 text-teal-700 ring-teal-200/80',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
  rose: 'bg-rose-50 text-rose-700 ring-rose-200/80',
  neutral: 'bg-zinc-100 text-zinc-700 ring-zinc-200/80',
};

const DOT_CLASSES = {
  slate: 'bg-slate-500',
  sky: 'bg-sky-500',
  indigo: 'bg-indigo-500',
  violet: 'bg-violet-500',
  purple: 'bg-purple-500',
  amber: 'bg-amber-500',
  orange: 'bg-orange-500',
  blue: 'bg-blue-500',
  teal: 'bg-teal-500',
  emerald: 'bg-emerald-500',
  rose: 'bg-rose-500',
  neutral: 'bg-zinc-500',
};

export function Badge({
  children,
  tone = 'slate',
  dot = false,
  className,
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap',
        TONE_CLASSES[tone] ?? TONE_CLASSES.slate,
        className
      )}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={cn('h-1.5 w-1.5 rounded-full', DOT_CLASSES[tone] ?? DOT_CLASSES.slate)}
        />
      )}
      {children}
    </span>
  );
}

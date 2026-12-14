import { cn } from '../../utils/cn';

export function Card({ children, className }) {
  return (
    <section
      className={cn(
        'rounded-xl border border-slate-200/90 bg-white shadow-xs',
        className
      )}
    >
      {children}
    </section>
  );
}

export function CardHeader({ children, className }) {
  return (
    <div
      className={cn(
        'flex flex-col gap-1 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between',
        className
      )}
    >
      {children}
    </div>
  );
}

export function CardTitle({ children, subtitle, className }) {
  return (
    <div className={cn('min-w-0', className)}>
      <h2 className="text-sm font-semibold text-slate-900 truncate">{children}</h2>
      {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
    </div>
  );
}

export function CardContent({ children, className }) {
  return <div className={cn('p-5', className)}>{children}</div>;
}

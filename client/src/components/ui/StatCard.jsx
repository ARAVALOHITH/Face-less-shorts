import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Card, CardContent } from './Card';
import { Skeleton } from './Skeleton';

export function StatCard({
  label,
  value,
  delta,
  deltaType = 'neutral', // 'positive' | 'negative' | 'neutral'
  hint,
  icon: Icon,
  isLoading = false,
}) {
  if (isLoading) {
    return (
      <Card>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-8 w-8 rounded-lg" />
          </div>
          <Skeleton className="h-7 w-20" />
          <Skeleton className="h-3 w-32" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="transition-shadow hover:shadow-sm">
      <CardContent>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 truncate">{label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              {value}
            </p>
          </div>
          {Icon && (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Icon className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
          )}
        </div>

        {(delta || hint) && (
          <div className="mt-3 flex items-center gap-2 text-xs">
            {delta && (
              <span
                className={cn(
                  'inline-flex items-center gap-0.5 font-medium',
                  deltaType === 'positive' && 'text-emerald-600',
                  deltaType === 'negative' && 'text-rose-600',
                  deltaType === 'neutral' && 'text-slate-600'
                )}
              >
                {deltaType === 'positive' && (
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {deltaType === 'negative' && (
                  <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {delta}
              </span>
            )}
            {hint && <span className="text-slate-400 truncate">{hint}</span>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

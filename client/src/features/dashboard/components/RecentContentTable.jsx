import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Badge } from '../../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/Card';
import { Skeleton } from '../../../components/ui/Skeleton';
import { formatCurrency, formatShortDate } from '../../../utils/formatters';
import { getStageMeta, getStatusMeta } from '../../../utils/workflowConstants';

export function RecentContentTable({ items = [], isLoading = false }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle subtitle="Latest activity with separate workflow stage and execution status">
          Recent Content Items
        </CardTitle>
        <Link
          to="/pipeline"
          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
        >
          View pipeline
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </CardHeader>

      <CardContent className="p-0">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4].map((row) => (
              <Skeleton key={row} className="h-11 w-full rounded-lg" />
            ))}
          </div>
        ) : (
          <>
            {/* Desktop / tablet table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th scope="col" className="px-5 py-3">Title</th>
                    <th scope="col" className="px-4 py-3">Category</th>
                    <th scope="col" className="px-4 py-3">Stage</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3 text-right">Est. Cost</th>
                    <th scope="col" className="px-5 py-3 text-right">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => {
                    const stage = getStageMeta(item.stage);
                    const status = getStatusMeta(item.status);
                    const categoryLabel = item.category?.name || 'Uncategorized';
                    return (
                      <tr
                        key={item.id}
                        className="transition-colors hover:bg-slate-50/80"
                      >
                        <td className="max-w-[260px] px-5 py-3.5 font-medium text-slate-900 truncate">
                          <Link
                            to={`/pipeline?search=${encodeURIComponent(item.title)}`}
                            className="hover:text-indigo-600"
                          >
                            {item.title}
                          </Link>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                          {categoryLabel}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge tone={stage.tone}>{stage.label}</Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge tone={status.tone} dot>
                            {status.label}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5 text-right text-xs font-medium text-slate-700 tabular-nums">
                          {formatCurrency(item.estimatedCostUsd)}
                        </td>
                        <td className="px-5 py-3.5 text-right text-xs text-slate-500 whitespace-nowrap">
                          {formatShortDate(item.updatedAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile stacked cards */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {items.map((item) => {
                const stage = getStageMeta(item.stage);
                const status = getStatusMeta(item.status);
                const categoryLabel = item.category?.name || 'Uncategorized';
                return (
                  <li key={item.id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/pipeline?search=${encodeURIComponent(item.title)}`}
                        className="text-sm font-medium text-slate-900 leading-snug hover:text-indigo-600"
                      >
                        {item.title}
                      </Link>
                      <span className="shrink-0 text-xs font-medium text-slate-700 tabular-nums">
                        {formatCurrency(item.estimatedCostUsd)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-500">{categoryLabel}</span>
                      <Badge tone={stage.tone}>{stage.label}</Badge>
                      <Badge tone={status.tone} dot>
                        {status.label}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Updated {formatShortDate(item.updatedAt)}
                    </p>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}

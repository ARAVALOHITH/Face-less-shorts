import { BookOpen, Pencil } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatCurrency, formatShortDate } from '../../utils/formatters';
import {
  getPriorityMeta,
  getStageMeta,
  getStatusMeta,
} from '../../utils/workflowConstants';

export function ContentDetailModal({ item, isOpen, onClose, onEdit }) {
  if (!item) return null;

  const stageMeta = getStageMeta(item.stage);
  const statusMeta = getStatusMeta(item.status);
  const priorityMeta = getPriorityMeta(item.priority);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={item.title}
      subtitle={item.category?.name || 'Uncategorized'}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={stageMeta.tone}>{stageMeta.label}</Badge>
          <Badge tone={statusMeta.tone} dot>
            {statusMeta.label}
          </Badge>
          <Badge tone={priorityMeta.tone}>Priority: {priorityMeta.label}</Badge>
        </div>

        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs sm:grid-cols-3">
          <div>
            <span className="block text-slate-400">Est. Cost</span>
            <span className="mt-0.5 block font-semibold text-slate-800 tabular-nums">
              {formatCurrency(item.estimatedCostUsd)}
            </span>
          </div>
          <div>
            <span className="block text-slate-400">Created</span>
            <span className="mt-0.5 block font-medium text-slate-700">
              {formatShortDate(item.createdAt)}
            </span>
          </div>
          <div>
            <span className="block text-slate-400">Last Updated</span>
            <span className="mt-0.5 block font-medium text-slate-700">
              {formatShortDate(item.updatedAt)}
            </span>
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Topic Summary
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
            {item.topicSummary || 'No topic summary provided.'}
          </p>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Tags
          </h3>
          {item.tags && item.tags.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {item.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                >
                  #{tag}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-xs text-slate-400">No tags</p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Link
            to={`/pipeline/${item.id}`}
            onClick={onClose}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-white px-3.5 text-sm font-medium text-slate-700 ring-1 ring-inset ring-slate-200 shadow-xs hover:bg-slate-50"
          >
            <BookOpen className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
            Research & Brief
          </Link>
          <Button
            onClick={() => {
              onClose();
              onEdit(item);
            }}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit item
          </Button>
        </div>
      </div>
    </Modal>
  );
}

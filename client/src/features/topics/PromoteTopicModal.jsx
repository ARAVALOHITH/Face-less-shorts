import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { getApiErrorMessage } from '../../services/apiClient';
import { CONTENT_PRIORITIES } from '../../utils/workflowConstants';

export function PromoteTopicModal({
  topic,
  isOpen,
  onClose,
  categories = [],
  onPromote,
}) {
  const activeCategories = useMemo(
    () => categories.filter((c) => c.isActive),
    [categories]
  );

  const isTopicCategoryActive = Boolean(
    topic && activeCategories.some((c) => c.id === topic.categoryId)
  );

  const [categoryId, setCategoryId] = useState('');
  const [priority, setPriority] = useState('medium');
  const [estimatedCostUsd, setEstimatedCostUsd] = useState('0');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen || !topic) return;
    setCategoryId(
      isTopicCategoryActive ? topic.categoryId : activeCategories[0]?.id || ''
    );
    setPriority('medium');
    setEstimatedCostUsd('0');
    setError('');
  }, [isOpen, topic, isTopicCategoryActive, activeCategories]);

  if (!topic) return null;

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;
    setError('');
    setIsSubmitting(true);

    try {
      await onPromote(topic.id, {
        ...(categoryId && { categoryId }),
        priority,
        estimatedCostUsd: Number(estimatedCostUsd) || 0,
      });
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to promote topic.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={isSubmitting ? () => {} : onClose}
      title="Promote to Content Pipeline"
      subtitle={`Create a pipeline item in Idea stage for "${topic.title}".`}
    >
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
        >
          {error}
        </div>
      )}

      {activeCategories.length === 0 ? (
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            No active categories are available. Reactivate or create a category before promoting.
          </p>
          <div className="flex justify-end">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {!isTopicCategoryActive && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              This topic&apos;s original category is inactive. Select an active category below to promote it.
            </div>
          )}

          <div>
            <label htmlFor="promote-cat" className="block text-xs font-medium text-slate-700">
              Target Category
            </label>
            <select
              id="promote-cat"
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
            >
              {activeCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="promote-priority" className="block text-xs font-medium text-slate-700">
                Priority
              </label>
              <select
                id="promote-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
              >
                {Object.entries(CONTENT_PRIORITIES).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="promote-cost" className="block text-xs font-medium text-slate-700">
                Est. Cost ($)
              </label>
              <input
                id="promote-cost"
                type="number"
                min="0"
                step="0.01"
                value={estimatedCostUsd}
                onChange={(e) => setEstimatedCostUsd(e.target.value)}
                className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting} disabled={isSubmitting}>
              Promote to Pipeline
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

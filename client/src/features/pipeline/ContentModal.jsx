import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { getApiErrorMessage } from '../../services/apiClient';
import {
  ALLOWED_STAGE_TRANSITIONS,
  CONTENT_PRIORITIES,
  CONTENT_STAGES,
  CONTENT_STATUSES,
  INITIAL_CONTENT_STAGES,
} from '../../utils/workflowConstants';

export function ContentModal({
  isOpen,
  onClose,
  initialItem,
  categories = [],
  onSave,
}) {
  const isEdit = Boolean(initialItem);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.isActive),
    [categories]
  );

  const existingInactiveCategory = useMemo(() => {
    if (!isEdit || !initialItem?.categoryId) return null;
    const match = categories.find((c) => c.id === initialItem.categoryId);
    return match && !match.isActive ? match : null;
  }, [isEdit, initialItem, categories]);

  const selectableCategories = useMemo(() => {
    if (existingInactiveCategory) {
      return [existingInactiveCategory, ...activeCategories];
    }
    return activeCategories;
  }, [existingInactiveCategory, activeCategories]);

  const defaultCategoryIdRef = useRef('');
  defaultCategoryIdRef.current = activeCategories[0]?.id || '';

  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [topicSummary, setTopicSummary] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [priority, setPriority] = useState('medium');
  const [stage, setStage] = useState('idea');
  const [status, setStatus] = useState('draft');
  const [estimatedCostUsd, setEstimatedCostUsd] = useState('0');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTitle(initialItem?.title || '');
    setCategoryId(initialItem?.categoryId || defaultCategoryIdRef.current);
    setTopicSummary(initialItem?.topicSummary || '');
    setTagsText((initialItem?.tags || []).join(', '));
    setPriority(initialItem?.priority || 'medium');
    setStage(initialItem?.stage || 'idea');
    setStatus(initialItem?.status || 'draft');
    setEstimatedCostUsd(String(initialItem?.estimatedCostUsd ?? 0));
    setError('');
  }, [isOpen, initialItem]);

  const allowedStageKeys = isEdit
    ? [
        initialItem.stage,
        ...(ALLOWED_STAGE_TRANSITIONS[initialItem.stage] ?? []),
      ]
    : INITIAL_CONTENT_STAGES;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);

    const parsedTags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    try {
      await onSave({
        title: title.trim(),
        categoryId,
        topicSummary: topicSummary.trim(),
        tags: parsedTags,
        priority,
        stage,
        status,
        estimatedCostUsd: Number(estimatedCostUsd) || 0,
      });
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save content item.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Content Item' : 'New Content Item'}
      subtitle={
        isEdit
          ? 'Stage transitions are validated against pipeline rules.'
          : 'Add a new video topic to your workspace pipeline.'
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
        >
          {error}
        </div>
      )}

      {activeCategories.length === 0 && !isEdit ? (
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            You need at least one active category before creating content.
          </p>
          <div className="flex justify-end">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="cnt-title" className="block text-xs font-medium text-slate-700">
              Title
            </label>
            <input
              id="cnt-title"
              type="text"
              required
              minLength={3}
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Why Solid-State Batteries Matter"
              className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cnt-category" className="block text-xs font-medium text-slate-700">
                Category
              </label>
              <select
                id="cnt-category"
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
              >
                {selectableCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.isActive ? cat.name : `${cat.name} (Inactive)`}
                  </option>
                ))}
              </select>
              {existingInactiveCategory && categoryId === existingInactiveCategory.id && (
                <p className="mt-1 text-[11px] text-amber-700">
                  Current category is inactive. Keep it as-is or switch to an active category.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="cnt-priority" className="block text-xs font-medium text-slate-700">
                Priority
              </label>
              <select
                id="cnt-priority"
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
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="cnt-stage" className="block text-xs font-medium text-slate-700">
                Stage
              </label>
              <select
                id="cnt-stage"
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
              >
                {allowedStageKeys.map((key) => (
                  <option key={key} value={key}>
                    {CONTENT_STAGES[key]?.label ?? key}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cnt-status" className="block text-xs font-medium text-slate-700">
                Status
              </label>
              <select
                id="cnt-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
              >
                {Object.entries(CONTENT_STATUSES).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cnt-cost" className="block text-xs font-medium text-slate-700">
                Est. Cost ($)
              </label>
              <input
                id="cnt-cost"
                type="number"
                min="0"
                step="0.01"
                value={estimatedCostUsd}
                onChange={(e) => setEstimatedCostUsd(e.target.value)}
                className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="cnt-summary" className="block text-xs font-medium text-slate-700">
              Topic Summary <span className="text-slate-400">(optional)</span>
            </label>
            <textarea
              id="cnt-summary"
              rows={2}
              maxLength={1000}
              value={topicSummary}
              onChange={(e) => setTopicSummary(e.target.value)}
              placeholder="Key angle, hook, or research notes..."
              className="mt-1.5 block w-full rounded-lg border border-slate-200 p-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="cnt-tags" className="block text-xs font-medium text-slate-700">
              Tags <span className="text-slate-400">(comma-separated)</span>
            </label>
            <input
              id="cnt-tags"
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="shorts, explainer, science"
              className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              {isEdit ? 'Save changes' : 'Create content'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

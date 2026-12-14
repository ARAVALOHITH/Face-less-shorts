import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { getApiErrorMessage } from '../../services/apiClient';

const SOURCE_OPTIONS = [
  { value: 'manual', label: 'Manual topic' },
  { value: 'trend', label: 'Trend' },
  { value: 'import', label: 'Import' },
];

export function TopicModal({
  isOpen,
  onClose,
  initialTopic,
  categories = [],
  onSave,
}) {
  const isEdit = Boolean(initialTopic);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.isActive),
    [categories]
  );

  const existingInactiveCategory = useMemo(() => {
    if (!isEdit || !initialTopic?.categoryId) return null;
    const match = categories.find((c) => c.id === initialTopic.categoryId);
    return match && !match.isActive ? match : null;
  }, [isEdit, initialTopic, categories]);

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
  const [angle, setAngle] = useState('');
  const [sourceType, setSourceType] = useState('manual');
  const [sourceUrl, setSourceUrl] = useState('');
  const [trendScore, setTrendScore] = useState('50');
  const [keywordsText, setKeywordsText] = useState('');
  const [status, setStatus] = useState('discovered');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTitle(initialTopic?.title || '');
    setCategoryId(initialTopic?.categoryId || defaultCategoryIdRef.current);
    setAngle(initialTopic?.angle || '');
    setSourceType(initialTopic?.sourceType || 'manual');
    setSourceUrl(initialTopic?.sourceUrl || '');
    setTrendScore(String(initialTopic?.trendScore ?? 50));
    setKeywordsText((initialTopic?.keywords || []).join(', '));
    setStatus(initialTopic?.status || 'discovered');
    setError('');
  }, [isOpen, initialTopic]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);

    const parsedKeywords = [
      ...new Set(
        keywordsText
          .split(',')
          .map((k) => k.trim().toLowerCase())
          .filter(Boolean)
      ),
    ];

    try {
      await onSave({
        title: title.trim(),
        categoryId,
        angle: angle.trim(),
        sourceType,
        sourceUrl: sourceUrl.trim(),
        trendScore: Math.min(100, Math.max(0, Number(trendScore) || 0)),
        keywords: parsedKeywords,
        status,
      });
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save topic.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Topic' : 'New Topic'}
      subtitle="Capture content ideas, keywords, and trend scores before promoting to the pipeline."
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
            Create at least one active category before adding topics.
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
            <label htmlFor="topic-title" className="block text-xs font-medium text-slate-700">
              Topic Title
            </label>
            <input
              id="topic-title"
              type="text"
              required
              minLength={3}
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. How AI is changing software development"
              className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="topic-cat" className="block text-xs font-medium text-slate-700">
                Category
              </label>
              <select
                id="topic-cat"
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
            </div>

            <div>
              <label htmlFor="topic-status" className="block text-xs font-medium text-slate-700">
                Status
              </label>
              <select
                id="topic-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
              >
                <option value="discovered">Discovered</option>
                <option value="shortlisted">Shortlisted</option>
                {isEdit && <option value="dismissed">Dismissed</option>}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="topic-source" className="block text-xs font-medium text-slate-700">
                Source Type
              </label>
              <select
                id="topic-source"
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value)}
                className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
              >
                {SOURCE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="topic-score" className="block text-xs font-medium text-slate-700">
                Trend Score (0–100)
              </label>
              <input
                id="topic-score"
                type="number"
                min="0"
                max="100"
                value={trendScore}
                onChange={(e) => setTrendScore(e.target.value)}
                className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="topic-url" className="block text-xs font-medium text-slate-700">
              Source URL <span className="text-slate-400">(optional, http/https)</span>
            </label>
            <input
              id="topic-url"
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://example.com/article"
              className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="topic-angle" className="block text-xs font-medium text-slate-700">
              Angle / Hook Notes <span className="text-slate-400">(optional)</span>
            </label>
            <textarea
              id="topic-angle"
              rows={2}
              maxLength={1000}
              value={angle}
              onChange={(e) => setAngle(e.target.value)}
              placeholder="Why this topic matters and how to frame it..."
              className="mt-1.5 block w-full rounded-lg border border-slate-200 p-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="topic-keywords" className="block text-xs font-medium text-slate-700">
              Keywords <span className="text-slate-400">(comma-separated)</span>
            </label>
            <input
              id="topic-keywords"
              type="text"
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
              placeholder="ai, software, future"
              className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              {isEdit ? 'Save changes' : 'Create topic'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

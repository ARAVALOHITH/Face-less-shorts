import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { getApiErrorMessage } from '../../services/apiClient';

const COLOR_PRESETS = [
  '#4f46e5',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#ef4444',
  '#64748b',
];

const ASPECT_OPTIONS = [
  { value: '9:16', label: '9:16 (Vertical Shorts / Reels)' },
  { value: '16:9', label: '16:9 (Landscape)' },
  { value: '1:1', label: '1:1 (Square)' },
];

export function CategoryModal({ isOpen, onClose, initialCategory, onSave }) {
  const isEdit = Boolean(initialCategory);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#4f46e5');
  const [defaultAspectRatio, setDefaultAspectRatio] = useState('9:16');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setName(initialCategory?.name || '');
    setDescription(initialCategory?.description || '');
    setColor(initialCategory?.color || '#4f46e5');
    setDefaultAspectRatio(initialCategory?.defaultAspectRatio || '9:16');
    setError('');
  }, [isOpen, initialCategory]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      await onSave({
        name: name.trim(),
        description: description.trim(),
        color,
        defaultAspectRatio,
      });
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save category.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Category' : 'New Category'}
      subtitle="Categories organize your workspace content across any niche."
    >
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="cat-name" className="block text-xs font-medium text-slate-700">
            Category Name
          </label>
          <input
            id="cat-name"
            type="text"
            required
            minLength={2}
            maxLength={50}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Tech & AI, Science Explained"
            className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
          />
        </div>

        <div>
          <label htmlFor="cat-desc" className="block text-xs font-medium text-slate-700">
            Description <span className="text-slate-400">(optional)</span>
          </label>
          <textarea
            id="cat-desc"
            rows={2}
            maxLength={240}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short summary of this content vertical..."
            className="mt-1.5 block w-full rounded-lg border border-slate-200 p-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cat-aspect" className="block text-xs font-medium text-slate-700">
              Default Aspect Ratio
            </label>
            <select
              id="cat-aspect"
              value={defaultAspectRatio}
              onChange={(e) => setDefaultAspectRatio(e.target.value)}
              className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
            >
              {ASPECT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700">Color Tag</span>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setColor(preset)}
                  aria-label={`Select color ${preset}`}
                  className={`h-6 w-6 rounded-full transition-transform cursor-pointer ${
                    color === preset ? 'ring-2 ring-slate-900 ring-offset-2 scale-110' : ''
                  }`}
                  style={{ backgroundColor: preset }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {isEdit ? 'Save changes' : 'Create category'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

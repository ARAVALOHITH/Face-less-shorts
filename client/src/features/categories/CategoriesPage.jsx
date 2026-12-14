import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Power, Tags } from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import { getApiErrorMessage } from '../../services/apiClient';
import { CategoryModal } from './CategoryModal';
import {
  createCategory,
  deactivateCategory,
  fetchCategories,
  updateCategory,
} from './categoriesService';

export function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'active' | 'inactive'
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);

  const [pendingDeactivate, setPendingDeactivate] = useState(null);
  const [isDeactivating, setIsDeactivating] = useState(false);
  const [deactivateError, setDeactivateError] = useState('');

  const loadCategories = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const params =
        filterMode === 'all'
          ? {}
          : { isActive: filterMode === 'active' ? 'true' : 'false' };
      const data = await fetchCategories(params);
      setCategories(data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load categories.'));
    } finally {
      setIsLoading(false);
    }
  }, [filterMode]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  async function handleSave(payload) {
    if (editingCategory) {
      await updateCategory(editingCategory.id, payload);
    } else {
      await createCategory(payload);
    }
    await loadCategories();
  }

  async function handleToggleActive(category) {
    if (category.isActive) {
      setDeactivateError('');
      setPendingDeactivate(category);
      return;
    }

    try {
      await updateCategory(category.id, { isActive: true });
      await loadCategories();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to activate category.'));
    }
  }

  async function handleConfirmDeactivate() {
    if (!pendingDeactivate || isDeactivating) return;
    setIsDeactivating(true);
    setDeactivateError('');
    try {
      await deactivateCategory(pendingDeactivate.id);
      setPendingDeactivate(null);
      await loadCategories();
    } catch (err) {
      setDeactivateError(
        getApiErrorMessage(err, 'Failed to deactivate category.')
      );
    } finally {
      setIsDeactivating(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        description="Configure dynamic, workspace-scoped content verticals and aspect ratio defaults."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
              {['all', 'active', 'inactive'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFilterMode(mode)}
                  className={`rounded-md px-2.5 py-1 capitalize transition-colors cursor-pointer ${
                    filterMode === mode
                      ? 'bg-slate-900 font-medium text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
            <Button
              onClick={() => {
                setEditingCategory(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New Category
            </Button>
          </>
        }
      />

      {error ? (
        <ErrorState
          title="Unable to load categories"
          description={error}
          onRetry={loadCategories}
        />
      ) : isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-40 rounded-xl" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="No categories found"
          description="Create your first content category to organize topics, scripts, and video projects."
          actionLabel="Create category"
          onAction={() => {
            setEditingCategory(null);
            setModalOpen(true);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <Card key={cat.id} className="flex flex-col justify-between">
              <CardContent className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    <h3 className="text-sm font-semibold text-slate-900 truncate">
                      {cat.name}
                    </h3>
                  </div>
                  <Badge tone={cat.isActive ? 'emerald' : 'slate'} dot>
                    {cat.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>

                <p className="text-xs text-slate-500 line-clamp-2 min-h-[2rem]">
                  {cat.description || 'No description provided.'}
                </p>

                <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>
                    Aspect: <strong className="text-slate-700">{cat.defaultAspectRatio}</strong>
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingCategory(cat);
                        setModalOpen(true);
                      }}
                      aria-label={`Edit ${cat.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleToggleActive(cat)}
                      aria-label={cat.isActive ? `Deactivate ${cat.name}` : `Activate ${cat.name}`}
                    >
                      <Power className="h-3.5 w-3.5" aria-hidden="true" />
                      {cat.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <CategoryModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialCategory={editingCategory}
        onSave={handleSave}
      />

      <ConfirmDialog
        isOpen={Boolean(pendingDeactivate)}
        onClose={() => setPendingDeactivate(null)}
        onConfirm={handleConfirmDeactivate}
        title="Deactivate category?"
        description={`Deactivating "${pendingDeactivate?.name ?? ''}" preserves existing content items, but prevents assigning new content to this category until reactivated.`}
        confirmLabel="Deactivate"
        isLoading={isDeactivating}
        error={deactivateError}
      />
    </div>
  );
}

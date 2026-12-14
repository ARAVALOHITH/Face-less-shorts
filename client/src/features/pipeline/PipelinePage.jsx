import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eye,
  FolderKanban,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import { getApiErrorMessage } from '../../services/apiClient';
import { formatCurrency, formatShortDate } from '../../utils/formatters';
import {
  CONTENT_STAGES,
  CONTENT_STATUSES,
  getPriorityMeta,
  getStageMeta,
  getStatusMeta,
} from '../../utils/workflowConstants';
import { fetchCategories } from '../categories/categoriesService';
import { ContentDetailModal } from './ContentDetailModal';
import { ContentModal } from './ContentModal';
import {
  createContentItem,
  deleteContentItem,
  fetchContentList,
  updateContentItem,
} from './contentService';

const SORT_OPTIONS = [
  { value: 'updatedAt:desc', label: 'Recently Updated' },
  { value: 'createdAt:desc', label: 'Newest First' },
  { value: 'createdAt:asc', label: 'Oldest First' },
  { value: 'estimatedCostUsd:desc', label: 'Cost: High to Low' },
  { value: 'estimatedCostUsd:asc', label: 'Cost: Low to High' },
  { value: 'title:asc', label: 'Title: A–Z' },
];

export function PipelinePage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const urlSearch = searchParams.get('search') || '';
  const stageFilter = searchParams.get('stage') || '';
  const statusFilter = searchParams.get('status') || '';
  const categoryFilter = searchParams.get('categoryId') || '';
  const sortBy = searchParams.get('sortBy') || 'updatedAt';
  const sortOrder = searchParams.get('sortOrder') || 'desc';
  const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [categories, setCategories] = useState([]);
  const [categoryError, setCategoryError] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [detailItem, setDetailItem] = useState(null);

  const [pendingDeleteItem, setPendingDeleteItem] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const hasActiveFilters = Boolean(
    urlSearch || stageFilter || statusFilter || categoryFilter
  );

  useEffect(() => {
    setSearchInput(urlSearch);
  }, [urlSearch]);

  const updateQueryParams = useCallback(
    (updates, resetPage = false) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(updates)) {
          if (value) {
            next.set(key, String(value));
          } else {
            next.delete(key);
          }
        }
        if (resetPage) {
          next.set('page', '1');
        }
        return next;
      });
    },
    [setSearchParams]
  );

  const clearAllFilters = useCallback(() => {
    setSearchInput('');
    setSearchParams({ page: '1', sortBy, sortOrder });
  }, [setSearchParams, sortBy, sortOrder]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === urlSearch) return;
    const timer = setTimeout(() => {
      updateQueryParams({ search: trimmed }, true);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, urlSearch, updateQueryParams]);

  const loadCategories = useCallback(async () => {
    setCategoryError('');
    try {
      const data = await fetchCategories();
      setCategories(data);
    } catch (err) {
      setCategoryError(
        getApiErrorMessage(err, 'Unable to load workspace categories.')
      );
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const loadContent = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const params = {
        page,
        limit: 10,
        sortBy,
        sortOrder,
        ...(urlSearch && { search: urlSearch }),
        ...(stageFilter && { stage: stageFilter }),
        ...(statusFilter && { status: statusFilter }),
        ...(categoryFilter && { categoryId: categoryFilter }),
      };
      const result = await fetchContentList(params);
      setItems(result.items);
      setMeta(result.meta);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load content pipeline.'));
    } finally {
      setIsLoading(false);
    }
  }, [page, sortBy, sortOrder, urlSearch, stageFilter, statusFilter, categoryFilter]);

  useEffect(() => {
    loadContent();
  }, [loadContent]);

  async function handleSave(payload) {
    if (editingItem) {
      await updateContentItem(editingItem.id, payload);
    } else {
      await createContentItem(payload);
    }
    await loadContent();
  }

  async function handleConfirmDelete() {
    if (!pendingDeleteItem || isDeleting) return;
    setIsDeleting(true);
    setDeleteError('');
    try {
      await deleteContentItem(pendingDeleteItem.id);
      setPendingDeleteItem(null);
      await loadContent();
    } catch (err) {
      setDeleteError(getApiErrorMessage(err, 'Unable to delete content item.'));
    } finally {
      setIsDeleting(false);
    }
  }

  const currentSortValue = `${sortBy}:${sortOrder}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Content Pipeline"
        description="Manage topics, stage transitions, execution status, and production estimates."
        actions={
          <Button
            onClick={() => {
              setEditingItem(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Content
          </Button>
        }
      />

      {categoryError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          <span>{categoryError}</span>
          <Button variant="secondary" size="sm" onClick={loadCategories}>
            Retry categories
          </Button>
        </div>
      )}

      {/* Search, Filters & Sort */}
      <Card>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search title, summary, tags..."
                aria-label="Search content"
                className="h-9 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
              />
            </div>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) =>
                updateQueryParams({ categoryId: e.target.value }, true)
              }
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.isActive ? cat.name : `${cat.name} (Inactive)`}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by stage"
              value={stageFilter}
              onChange={(e) => updateQueryParams({ stage: e.target.value }, true)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700"
            >
              <option value="">All Stages</option>
              {Object.entries(CONTENT_STAGES).map(([key, val]) => (
                <option key={key} value={key}>
                  {val.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => updateQueryParams({ status: e.target.value }, true)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700"
            >
              <option value="">All Statuses</option>
              {Object.entries(CONTENT_STATUSES).map(([key, val]) => (
                <option key={key} value={key}>
                  {val.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort content"
              value={currentSortValue}
              onChange={(e) => {
                const [nextSortBy, nextSortOrder] = e.target.value.split(':');
                updateQueryParams(
                  { sortBy: nextSortBy, sortOrder: nextSortOrder },
                  true
                );
              }}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilters && (
            <div className="flex justify-end">
              <Button variant="ghost" size="sm" onClick={clearAllFilters}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Clear filters
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {error ? (
        <ErrorState
          title="Unable to load pipeline"
          description={error}
          onRetry={loadContent}
        />
      ) : isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((row) => (
            <Skeleton key={row} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            icon={FolderKanban}
            title="No content items match your filters"
            description="Try adjusting or clearing your search and filter criteria."
            actionLabel="Clear filters"
            onAction={clearAllFilters}
          />
        ) : (
          <EmptyState
            icon={FolderKanban}
            title="No content in this workspace yet"
            description="Add your first content topic to start tracking it through your production pipeline."
            actionLabel="New Content"
            onAction={() => {
              setEditingItem(null);
              setModalOpen(true);
            }}
          />
        )
      ) : (
        <Card>
          <CardContent className="p-0">
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th scope="col" className="px-5 py-3">Title</th>
                    <th scope="col" className="px-4 py-3">Category</th>
                    <th scope="col" className="px-4 py-3">Stage</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3">Priority</th>
                    <th scope="col" className="px-4 py-3 text-right">Est. Cost</th>
                    <th scope="col" className="px-4 py-3 text-right">Updated</th>
                    <th scope="col" className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => {
                    const stageMeta = getStageMeta(item.stage);
                    const statusMeta = getStatusMeta(item.status);
                    const priorityMeta = getPriorityMeta(item.priority);
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/80">
                        <td className="max-w-[240px] px-5 py-3.5 font-medium text-slate-900 truncate">
                          <button
                            type="button"
                            onClick={() => setDetailItem(item)}
                            className="text-left hover:text-indigo-600 cursor-pointer truncate max-w-full"
                          >
                            {item.title}
                          </button>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                          {item.category?.name || 'Uncategorized'}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge tone={stageMeta.tone}>{stageMeta.label}</Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge tone={statusMeta.tone} dot>
                            {statusMeta.label}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge tone={priorityMeta.tone}>{priorityMeta.label}</Badge>
                        </td>
                        <td className="px-4 py-3.5 text-right text-xs font-medium text-slate-700 tabular-nums">
                          {formatCurrency(item.estimatedCostUsd)}
                        </td>
                        <td className="px-4 py-3.5 text-right text-xs text-slate-500 whitespace-nowrap">
                          {formatShortDate(item.updatedAt)}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Link
                              to={`/pipeline/${item.id}`}
                              aria-label={`Open brief for ${item.title}`}
                              title="Research & Brief"
                              className="inline-flex h-8 items-center justify-center rounded-lg px-2 text-slate-600 hover:bg-slate-100 hover:text-indigo-600"
                            >
                              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`View ${item.title}`}
                              onClick={() => setDetailItem(item)}
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Edit ${item.title}`}
                              onClick={() => {
                                setEditingItem(item);
                                setModalOpen(true);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Delete ${item.title}`}
                              onClick={() => {
                                setDeleteError('');
                                setPendingDeleteItem(item);
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                            </Button>
                          </div>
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
                const stageMeta = getStageMeta(item.stage);
                const statusMeta = getStatusMeta(item.status);
                return (
                  <li key={item.id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setDetailItem(item)}
                        className="text-left text-sm font-medium text-slate-900 hover:text-indigo-600 cursor-pointer"
                      >
                        {item.title}
                      </button>
                      <span className="shrink-0 text-xs font-medium text-slate-700 tabular-nums">
                        {formatCurrency(item.estimatedCostUsd)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-500">
                        {item.category?.name || 'Uncategorized'}
                      </span>
                      <Badge tone={stageMeta.tone}>{stageMeta.label}</Badge>
                      <Badge tone={statusMeta.tone} dot>
                        {statusMeta.label}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-slate-400">
                        Updated {formatShortDate(item.updatedAt)}
                      </span>
                      <div className="flex items-center gap-1">
                        <Link
                          to={`/pipeline/${item.id}`}
                          className="inline-flex h-8 items-center rounded-lg px-2.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                        >
                          Brief
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDetailItem(item)}
                        >
                          View
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingItem(item);
                            setModalOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setDeleteError('');
                            setPendingDeleteItem(item);
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Pagination */}
            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
              <span>
                Page <strong className="text-slate-800">{meta.page}</strong> of{' '}
                <strong className="text-slate-800">{meta.totalPages}</strong> ({meta.total}{' '}
                items)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={meta.page <= 1}
                  onClick={() =>
                    updateQueryParams({ page: Math.max(1, page - 1) })
                  }
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => updateQueryParams({ page: page + 1 })}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <ContentDetailModal
        item={detailItem}
        isOpen={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        onEdit={(item) => {
          setEditingItem(item);
          setModalOpen(true);
        }}
      />

      <ContentModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialItem={editingItem}
        categories={categories}
        onSave={handleSave}
      />

      <ConfirmDialog
        isOpen={Boolean(pendingDeleteItem)}
        onClose={() => setPendingDeleteItem(null)}
        onConfirm={handleConfirmDelete}
        title="Delete content item?"
        description={`Are you sure you want to remove "${pendingDeleteItem?.title ?? ''}" from your active pipeline?`}
        confirmLabel="Delete item"
        isLoading={isDeleting}
        error={deleteError}
      />
    </div>
  );
}

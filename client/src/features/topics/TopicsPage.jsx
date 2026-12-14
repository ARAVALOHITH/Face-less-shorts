import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Lightbulb,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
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
import { fetchCategories } from '../categories/categoriesService';
import { PromoteTopicModal } from './PromoteTopicModal';
import { TopicModal } from './TopicModal';
import {
  createTopic,
  deleteTopic,
  fetchTopics,
  promoteTopic,
  updateTopic,
} from './topicsService';

const STATUS_META = {
  discovered: { label: 'Discovered', tone: 'sky' },
  shortlisted: { label: 'Shortlisted', tone: 'indigo' },
  converted: { label: 'Converted', tone: 'emerald' },
  dismissed: { label: 'Dismissed', tone: 'slate' },
};

const SOURCE_LABELS = {
  manual: 'Manual topic',
  trend: 'Trend',
  import: 'Import',
};

const SORT_OPTIONS = [
  { value: 'trendScore:desc', label: 'Highest Trend Score' },
  { value: 'createdAt:desc', label: 'Newest First' },
  { value: 'updatedAt:desc', label: 'Recently Updated' },
  { value: 'title:asc', label: 'Title: A–Z' },
];

export function TopicsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const urlSearch = searchParams.get('search') || '';
  const statusFilter = searchParams.get('status') || '';
  const categoryFilter = searchParams.get('categoryId') || '';
  const sortBy = searchParams.get('sortBy') || 'trendScore';
  const sortOrder = searchParams.get('sortOrder') || 'desc';
  const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [categories, setCategories] = useState([]);
  const [categoryError, setCategoryError] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [bannerNotice, setBannerNotice] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState(null);
  const [promotingTopic, setPromotingTopic] = useState(null);

  const [pendingDelete, setPendingDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const hasActiveFilters = Boolean(urlSearch || statusFilter || categoryFilter);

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

  const loadTopics = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const params = {
        page,
        limit: 10,
        sortBy,
        sortOrder,
        ...(urlSearch && { search: urlSearch }),
        ...(statusFilter && { status: statusFilter }),
        ...(categoryFilter && { categoryId: categoryFilter }),
      };
      const result = await fetchTopics(params);
      setItems(result.items);
      setMeta(result.meta);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load topics.'));
    } finally {
      setIsLoading(false);
    }
  }, [page, sortBy, sortOrder, urlSearch, statusFilter, categoryFilter]);

  useEffect(() => {
    loadTopics();
  }, [loadTopics]);

  async function handleSave(payload) {
    if (editingTopic) {
      await updateTopic(editingTopic.id, payload);
    } else {
      await createTopic(payload);
    }
    await loadTopics();
  }

  async function handleQuickStatus(topic, nextStatus) {
    setBannerNotice('');
    try {
      await updateTopic(topic.id, { status: nextStatus });
      await loadTopics();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update topic status.'));
    }
  }

  async function handlePromote(topicId, payload) {
    const result = await promoteTopic(topicId, payload);
    setBannerNotice(`"${result.topic.title}" promoted to Content Pipeline.`);
    await loadTopics();
  }

  async function handleConfirmDelete() {
    if (!pendingDelete || isDeleting) return;
    setIsDeleting(true);
    setDeleteError('');
    try {
      await deleteTopic(pendingDelete.id);
      setPendingDelete(null);
      await loadTopics();
    } catch (err) {
      setDeleteError(getApiErrorMessage(err, 'Unable to delete topic.'));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Topic Discovery & Inbox"
        description="Capture, score, shortlist, and promote video ideas into your production pipeline."
        actions={
          <Button
            onClick={() => {
              setEditingTopic(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Topic
          </Button>
        }
      />

      {bannerNotice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800"
        >
          <span>{bannerNotice}</span>
          <Link
            to="/pipeline"
            className="inline-flex items-center gap-1 font-semibold text-emerald-900 underline"
          >
            Open Pipeline
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}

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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search title, angle, keywords..."
                aria-label="Search topics"
                className="h-9 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
              />
            </div>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => updateQueryParams({ status: e.target.value }, true)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700"
            >
              <option value="">All Statuses</option>
              {Object.entries(STATUS_META).map(([key, val]) => (
                <option key={key} value={key}>
                  {val.label}
                </option>
              ))}
            </select>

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
              aria-label="Sort topics"
              value={`${sortBy}:${sortOrder}`}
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
          title="Unable to load topics"
          description={error}
          onRetry={loadTopics}
        />
      ) : isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((item) => (
            <Skeleton key={item} className="h-48 rounded-xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            icon={Lightbulb}
            title="No topics match your filters"
            description="Adjust or clear your search and filter criteria."
            actionLabel="Clear filters"
            onAction={clearAllFilters}
          />
        ) : (
          <EmptyState
            icon={Lightbulb}
            title="No topics in your inbox yet"
            description="Add trending or manual video ideas here, shortlist the best ones, and promote them into your pipeline."
            actionLabel="New Topic"
            onAction={() => {
              setEditingTopic(null);
              setModalOpen(true);
            }}
          />
        )
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {items.map((topic) => {
              const statusMeta = STATUS_META[topic.status] ?? STATUS_META.discovered;
              const isShortlisted = topic.status === 'shortlisted';
              const isConverted = topic.status === 'converted';
              const isDismissed = topic.status === 'dismissed';

              return (
                <Card
                  key={topic.id}
                  className={
                    isShortlisted
                      ? 'ring-1 ring-indigo-500/40 bg-indigo-50/15'
                      : isDismissed
                        ? 'opacity-80'
                        : ''
                  }
                >
                  <CardContent className="flex h-full flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-base font-semibold text-slate-900 leading-snug">
                            {topic.title}
                          </h3>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                aria-hidden="true"
                                className="h-2 w-2 rounded-full"
                                style={{
                                  backgroundColor: topic.category?.color || '#64748b',
                                }}
                              />
                              {topic.category?.name || 'Uncategorized'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {SOURCE_LABELS[topic.sourceType] ?? topic.sourceType}
                            </span>
                            {topic.sourceUrl && (
                              <a
                                href={topic.sourceUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-0.5 text-indigo-600 hover:underline"
                              >
                                Source
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </a>
                            )}
                          </div>
                        </div>

                        <Badge tone={statusMeta.tone} dot>
                          {statusMeta.label}
                        </Badge>
                      </div>

                      {topic.angle && (
                        <p className="text-xs leading-relaxed text-slate-600 line-clamp-2">
                          {topic.angle}
                        </p>
                      )}

                      <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl bg-slate-50 px-3.5 py-2.5">
                        <div>
                          <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                            Trend score
                          </span>
                          <span className="text-xl font-bold tracking-tight text-slate-900 tabular-nums">
                            {topic.trendScore}
                            <span className="text-xs font-medium text-slate-400">/100</span>
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {topic.keywords && topic.keywords.length > 0 ? (
                            topic.keywords.map((kw) => (
                              <span
                                key={kw}
                                className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200/80"
                              >
                                {kw}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              No keywords
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <div className="flex flex-wrap items-center gap-1">
                        {!isConverted && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingTopic(topic);
                              setModalOpen(true);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </Button>
                        )}
                        {topic.status === 'discovered' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleQuickStatus(topic, 'shortlisted')}
                          >
                            <Sparkles className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                            Shortlist
                          </Button>
                        )}
                        {topic.status === 'shortlisted' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleQuickStatus(topic, 'dismissed')}
                          >
                            Dismiss
                          </Button>
                        )}
                        {topic.status === 'dismissed' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleQuickStatus(topic, 'discovered')}
                          >
                            Restore
                          </Button>
                        )}
                        {!isConverted && (
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Delete ${topic.title}`}
                            onClick={() => {
                              setDeleteError('');
                              setPendingDelete(topic);
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                          </Button>
                        )}
                      </div>

                      {isConverted ? (
                        <Link
                          to={`/pipeline?search=${encodeURIComponent(topic.title)}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
                        >
                          View in Pipeline
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      ) : !isDismissed ? (
                        <Button
                          size="sm"
                          onClick={() => setPromotingTopic(topic)}
                        >
                          Promote to Pipeline
                        </Button>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200/90 bg-white px-5 py-3 text-xs text-slate-500">
            <span>
              Page <strong className="text-slate-800">{meta.page}</strong> of{' '}
              <strong className="text-slate-800">{meta.totalPages}</strong> ({meta.total}{' '}
              topics)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={meta.page <= 1}
                onClick={() => updateQueryParams({ page: Math.max(1, page - 1) })}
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
        </>
      )}

      <TopicModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialTopic={editingTopic}
        categories={categories}
        onSave={handleSave}
      />

      <PromoteTopicModal
        topic={promotingTopic}
        isOpen={Boolean(promotingTopic)}
        onClose={() => setPromotingTopic(null)}
        categories={categories}
        onPromote={handlePromote}
      />

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete topic?"
        description={`Are you sure you want to remove "${pendingDelete?.title ?? ''}" from your topic inbox?`}
        confirmLabel="Delete topic"
        isLoading={isDeleting}
        error={deleteError}
      />
    </div>
  );
}

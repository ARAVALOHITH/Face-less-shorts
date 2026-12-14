import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  DollarSign,
  Film,
  Plus,
  RotateCw,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { StatCard } from '../../components/ui/StatCard';
import { getApiErrorMessage } from '../../services/apiClient';
import { formatCompactNumber, formatCurrency } from '../../utils/formatters';
import { CONTENT_STAGES, getStageMeta } from '../../utils/workflowConstants';
import { fetchContentList, fetchContentSummary } from '../pipeline/contentService';
import { CategoryBreakdown } from './components/CategoryBreakdown';
import { PipelineStageChart } from './components/PipelineStageChart';
import { ProductionTrendChart } from './components/ProductionTrendChart';
import { RecentContentTable } from './components/RecentContentTable';

export function DashboardPage() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [recentItems, setRecentItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [summaryData, listData] = await Promise.all([
        fetchContentSummary(),
        fetchContentList({ limit: 5, sortBy: 'updatedAt', sortOrder: 'desc' }),
      ]);
      setSummary(summaryData);
      setRecentItems(listData.items);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load workspace overview.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const kpis = summary?.kpis ?? {
    totalItems: 0,
    activeItems: 0,
    inReview: 0,
    publishedCount: 0,
    estimatedCostUsd: 0,
  };

  const stageCounts = new Map(
    (summary?.byStage ?? []).map((entry) => [entry.stage, entry.count])
  );
  const stageDistribution = Object.keys(CONTENT_STAGES).map((stageKey) => ({
    stage: getStageMeta(stageKey).label,
    count: stageCounts.get(stageKey) ?? 0,
  }));

  const totalForShare = kpis.totalItems || 1;
  const categoryBreakdown = (summary?.byCategory ?? []).map((cat) => ({
    ...cat,
    share: Math.round((cat.count / totalForShare) * 100),
  }));

  const isEmpty = !isLoading && !error && kpis.totalItems === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Studio Overview"
        description="Track your short-form video pipeline, multi-category output, and estimated production costs."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={loadDashboard}
              disabled={isLoading}
              aria-label="Refresh dashboard"
            >
              <RotateCw
                className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Refresh
            </Button>
            <Button onClick={() => navigate('/pipeline')}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Manage Pipeline
            </Button>
          </>
        }
      />

      {error ? (
        <ErrorState
          title="Unable to load workspace overview"
          description={error}
          onRetry={loadDashboard}
        />
      ) : isEmpty ? (
        <EmptyState
          title="No content in this workspace yet"
          description="Create a category and add your first content topic to see live pipeline analytics here."
          actionLabel="Open Content Pipeline"
          onAction={() => navigate('/pipeline')}
        />
      ) : (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Active Pipeline Items"
              value={formatCompactNumber(kpis.activeItems)}
              hint="in production"
              icon={Film}
              isLoading={isLoading}
            />
            <StatCard
              label="Pending Review"
              value={formatCompactNumber(kpis.inReview)}
              hint="awaiting approval"
              icon={Clock}
              isLoading={isLoading}
            />
            <StatCard
              label="Published Videos"
              value={formatCompactNumber(kpis.publishedCount)}
              hint={`across ${categoryBreakdown.length} categories`}
              icon={CheckCircle2}
              isLoading={isLoading}
            />
            <StatCard
              label="Est. Production Cost"
              value={formatCurrency(kpis.estimatedCostUsd)}
              hint="workspace total"
              icon={DollarSign}
              isLoading={isLoading}
            />
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <PipelineStageChart
                data={stageDistribution}
                isLoading={isLoading}
              />
            </div>
            <div className="lg:col-span-5">
              <ProductionTrendChart
                data={summary?.weeklyTrend ?? []}
                isLoading={isLoading}
              />
            </div>
          </div>

          {/* Recent Content & Category Breakdown */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <RecentContentTable
                items={recentItems}
                isLoading={isLoading}
              />
            </div>
            <div className="lg:col-span-4">
              <CategoryBreakdown
                categories={categoryBreakdown}
                isLoading={isLoading}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, FileText } from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import { getApiErrorMessage } from '../../services/apiClient';
import { getStageMeta, getStatusMeta } from '../../utils/workflowConstants';
import { fetchContentById } from '../pipeline/contentService';
import { ScriptStudio } from '../scripts/ScriptStudio';
import { BriefEditor } from './BriefEditor';
import { fetchBrief, saveBrief } from './briefsService';

export function ContentWorkspacePage() {
  const { id } = useParams();
  const [activeTab, setActiveTab] = useState('brief'); // 'brief' | 'script'
  const [content, setContent] = useState(null);
  const [brief, setBrief] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadWorkspace = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [contentData, briefData] = await Promise.all([
        fetchContentById(id),
        fetchBrief(id),
      ]);
      setContent(contentData);
      setBrief(briefData);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load content workspace.'));
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  async function handleSaveBrief(payload) {
    const saved = await saveBrief(id, payload);
    setBrief(saved);
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  if (error || !content) {
    return (
      <div className="space-y-4">
        <Link
          to="/pipeline"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Content Pipeline
        </Link>
        <ErrorState
          title="Unable to load content workspace"
          description={error || 'Content item not found.'}
          onRetry={loadWorkspace}
        />
      </div>
    );
  }

  const stageMeta = getStageMeta(content.stage);
  const statusMeta = getStatusMeta(content.status);

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/pipeline"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Content Pipeline
        </Link>
      </div>

      <PageHeader
        title={content.title}
        description={content.category?.name || 'Uncategorized'}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={stageMeta.tone}>{stageMeta.label}</Badge>
            <Badge tone={statusMeta.tone} dot>
              {statusMeta.label}
            </Badge>
          </div>
        }
      />

      {/* Pre-production Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-px" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'brief'}
          onClick={() => setActiveTab('brief')}
          className={`inline-flex items-center gap-2 border-b-2 px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'brief'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          Research & Brief
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'script'}
          onClick={() => setActiveTab('script')}
          className={`inline-flex items-center gap-2 border-b-2 px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'script'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          Script Studio
        </button>
      </div>

      {activeTab === 'brief' ? (
        <BriefEditor initialBrief={brief} onSave={handleSaveBrief} />
      ) : (
        <ScriptStudio content={content} brief={brief} />
      )}
    </div>
  );
}

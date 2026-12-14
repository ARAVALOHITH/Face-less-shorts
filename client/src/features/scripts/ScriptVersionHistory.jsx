import { useState } from 'react';
import { CheckCircle2, GitCompare, History, RotateCcw } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { formatShortDate } from '../../utils/formatters';
import { VIDEO_STYLES } from './scriptConstants';

export function ScriptVersionHistory({
  versions = [],
  onActivate,
  onRestore,
  busyVersionId = '',
}) {
  const [compareVersion, setCompareVersion] = useState(null);
  const activeVersion = versions.find((v) => v.isActive) ?? versions[0] ?? null;

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle subtitle={`${versions.length} immutable saved version(s)`}>
            <span className="inline-flex items-center gap-1.5">
              <History className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              Version History
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {versions.length === 0 ? (
            <p className="text-xs text-slate-500">
              No saved versions yet. Save your first script version to start tracking history.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {versions.map((ver) => {
                const styleName = VIDEO_STYLES[ver.styleId]?.name ?? ver.styleId;
                const isBusy = busyVersionId === ver.id;
                return (
                  <li
                    key={ver.id}
                    className={`rounded-xl border p-3 text-xs ${
                      ver.isActive
                        ? 'border-indigo-300 bg-indigo-50/40'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          v{ver.versionNumber}
                        </span>
                        <Badge tone={ver.isActive ? 'indigo' : 'slate'}>
                          {ver.isActive ? 'Active' : ver.source}
                        </Badge>
                        <span className="text-slate-500">{styleName}</span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {formatShortDate(ver.createdAt)}
                      </span>
                    </div>

                    <p className="mt-1.5 text-slate-600">
                      {ver.wordCount} words · ~{ver.estimatedDurationSec}s est.
                      {ver.notes ? ` · "${ver.notes}"` : ''}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {!ver.isActive && (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={isBusy}
                          isLoading={isBusy}
                          onClick={() => onActivate(ver.id)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                          Set Active
                        </Button>
                      )}
                      {activeVersion && activeVersion.id !== ver.id && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setCompareVersion(ver)}
                        >
                          <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
                          Compare
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => onRestore(ver.id)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Restore
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Modal
        isOpen={Boolean(compareVersion)}
        onClose={() => setCompareVersion(null)}
        title={`Compare v${compareVersion?.versionNumber ?? ''} vs Active v${activeVersion?.versionNumber ?? ''}`}
        subtitle="Side-by-side narration line comparison"
      >
        {compareVersion && activeVersion && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
            <div className="space-y-2">
              <h3 className="font-semibold text-slate-700">
                v{compareVersion.versionNumber} ({compareVersion.wordCount} words)
              </h3>
              <ol className="space-y-1.5">
                {compareVersion.script.lines.map((ln, idx) => (
                  <li key={idx} className="rounded-lg bg-slate-50 p-2 text-slate-700">
                    <span className="mr-1.5 font-semibold text-slate-400">{idx + 1}.</span>
                    {ln.text}
                  </li>
                ))}
              </ol>
            </div>
            <div className="space-y-2">
              <h3 className="font-semibold text-indigo-700">
                Active v{activeVersion.versionNumber} ({activeVersion.wordCount} words)
              </h3>
              <ol className="space-y-1.5">
                {activeVersion.script.lines.map((ln, idx) => (
                  <li key={idx} className="rounded-lg bg-indigo-50/50 p-2 text-slate-800">
                    <span className="mr-1.5 font-semibold text-indigo-400">{idx + 1}.</span>
                    {ln.text}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

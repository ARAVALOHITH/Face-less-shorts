import { useEffect, useState } from 'react';
import { ExternalLink, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { getApiErrorMessage } from '../../services/apiClient';
import { formatShortDate } from '../../utils/formatters';

const TONE_OPTIONS = [
  { value: 'educational', label: 'Educational' },
  { value: 'storytelling', label: 'Storytelling' },
  { value: 'analytical', label: 'Analytical' },
  { value: 'conversational', label: 'Conversational' },
];

export function BriefEditor({ initialBrief, onSave }) {
  const [hook, setHook] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [coreTakeaway, setCoreTakeaway] = useState('');
  const [targetDurationSec, setTargetDurationSec] = useState('60');
  const [tone, setTone] = useState('educational');
  const [isReviewed, setIsReviewed] = useState(false);
  const [keyPoints, setKeyPoints] = useState([]);
  const [newPoint, setNewPoint] = useState('');
  const [researchNotes, setResearchNotes] = useState('');
  const [sources, setSources] = useState([]);
  const [sourceTitle, setSourceTitle] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceNotes, setSourceNotes] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    if (!initialBrief) return;
    setHook(initialBrief.hook || '');
    setTargetAudience(initialBrief.targetAudience || '');
    setCoreTakeaway(initialBrief.coreTakeaway || '');
    setTargetDurationSec(String(initialBrief.targetDurationSec ?? 60));
    setTone(initialBrief.tone || 'educational');
    setIsReviewed(Boolean(initialBrief.isReviewed));
    setKeyPoints(initialBrief.keyPoints || []);
    setResearchNotes(initialBrief.researchNotes || '');
    setSources(initialBrief.sources || []);
  }, [initialBrief]);

  function handleAddPoint() {
    const trimmed = newPoint.trim();
    if (!trimmed || keyPoints.length >= 20) return;
    if (!keyPoints.includes(trimmed)) {
      setKeyPoints((prev) => [...prev, trimmed]);
    }
    setNewPoint('');
  }

  function handleAddSource() {
    const t = sourceTitle.trim();
    const u = sourceUrl.trim();
    if (!t || !u || sources.length >= 20) return;

    try {
      const parsed = new URL(u);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setFeedback({ type: 'error', text: 'Source URL must start with http:// or https://.' });
        return;
      }
    } catch {
      setFeedback({ type: 'error', text: 'Please enter a valid source URL.' });
      return;
    }

    setFeedback({ type: '', text: '' });
    setSources((prev) => [...prev, { title: t, url: u, notes: sourceNotes.trim() }]);
    setSourceTitle('');
    setSourceUrl('');
    setSourceNotes('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback({ type: '', text: '' });
    setIsSaving(true);

    try {
      await onSave({
        hook: hook.trim(),
        targetAudience: targetAudience.trim(),
        coreTakeaway: coreTakeaway.trim(),
        targetDurationSec: Math.min(300, Math.max(15, Number(targetDurationSec) || 60)),
        tone,
        isReviewed,
        keyPoints,
        researchNotes: researchNotes.trim(),
        sources,
      });
      setFeedback({ type: 'success', text: 'Content brief and research saved.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getApiErrorMessage(err, 'Unable to save content brief.'),
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {feedback.text && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Core Brief */}
        <div className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle subtitle="Define the opening hook, audience, and core message">
                Brief Structure
              </CardTitle>
              {initialBrief?.updatedAt && (
                <span className="text-[11px] text-slate-400">
                  Saved {formatShortDate(initialBrief.updatedAt)}
                </span>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label htmlFor="brief-hook" className="block text-xs font-medium text-slate-700">
                  Opening Hook
                </label>
                <textarea
                  id="brief-hook"
                  rows={2}
                  maxLength={500}
                  value={hook}
                  onChange={(e) => setHook(e.target.value)}
                  placeholder="First 3-second attention grabber..."
                  className="mt-1.5 block w-full rounded-lg border border-slate-200 p-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="brief-audience" className="block text-xs font-medium text-slate-700">
                    Target Audience
                  </label>
                  <input
                    id="brief-audience"
                    type="text"
                    maxLength={200}
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value)}
                    placeholder="e.g. Tech-curious creators"
                    className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
                  />
                </div>

                <div>
                  <label htmlFor="brief-tone" className="block text-xs font-medium text-slate-700">
                    Tone
                  </label>
                  <select
                    id="brief-tone"
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900"
                  >
                    {TONE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="brief-duration" className="block text-xs font-medium text-slate-700">
                    Target Duration (sec)
                  </label>
                  <input
                    id="brief-duration"
                    type="number"
                    min="15"
                    max="300"
                    value={targetDurationSec}
                    onChange={(e) => setTargetDurationSec(e.target.value)}
                    className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="brief-takeaway" className="block text-xs font-medium text-slate-700">
                  Core Takeaway
                </label>
                <textarea
                  id="brief-takeaway"
                  rows={2}
                  maxLength={500}
                  value={coreTakeaway}
                  onChange={(e) => setCoreTakeaway(e.target.value)}
                  placeholder="The single main idea viewers should remember..."
                  className="mt-1.5 block w-full rounded-lg border border-slate-200 p-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
                />
              </div>

              {/* Key Points */}
              <div>
                <label htmlFor="brief-point-input" className="block text-xs font-medium text-slate-700">
                  Key Talking Points ({keyPoints.length}/20)
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="brief-point-input"
                    type="text"
                    maxLength={240}
                    value={newPoint}
                    onChange={(e) => setNewPoint(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddPoint();
                      }
                    }}
                    placeholder="Add a key point and press Enter..."
                    className="h-9 flex-1 rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
                  />
                  <Button type="button" variant="secondary" size="md" onClick={handleAddPoint}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add
                  </Button>
                </div>

                {keyPoints.length > 0 && (
                  <ul className="mt-3 space-y-1.5">
                    {keyPoints.map((point, index) => (
                      <li
                        key={point}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-800"
                      >
                        <span>
                          <strong className="mr-2 text-slate-400">{index + 1}.</strong>
                          {point}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setKeyPoints((prev) => prev.filter((_, i) => i !== index))
                          }
                          aria-label={`Remove point ${index + 1}`}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle subtitle="Detailed facts, stats, and narrative notes">
                Research Notes
              </CardTitle>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {researchNotes.length}/8000
              </span>
            </CardHeader>
            <CardContent>
              <textarea
                aria-label="Research notes"
                rows={7}
                maxLength={8000}
                value={researchNotes}
                onChange={(e) => setResearchNotes(e.target.value)}
                placeholder="Paste verified facts, timelines, quotes, and visual references..."
                className="block w-full rounded-lg border border-slate-200 p-3 text-sm leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
              />
            </CardContent>
          </Card>
        </div>

        {/* Right: Sources & Review */}
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle subtitle="Verified http/https reference links ({sources.length}/20)">
                Research Sources
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                <input
                  type="text"
                  maxLength={160}
                  value={sourceTitle}
                  onChange={(e) => setSourceTitle(e.target.value)}
                  placeholder="Source title (e.g. Official Report)"
                  aria-label="Source title"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900"
                />
                <input
                  type="url"
                  maxLength={500}
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://..."
                  aria-label="Source URL"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900"
                />
                <input
                  type="text"
                  maxLength={500}
                  value={sourceNotes}
                  onChange={(e) => setSourceNotes(e.target.value)}
                  placeholder="Optional citation note..."
                  aria-label="Source note"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleAddSource}
                  className="w-full"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add source
                </Button>
              </div>

              {sources.length === 0 ? (
                <p className="text-xs text-slate-400">No sources added yet.</p>
              ) : (
                <ul className="space-y-2.5">
                  {sources.map((src, index) => (
                    <li
                      key={`${src.url}-${index}`}
                      className="rounded-lg border border-slate-200/80 bg-white p-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline break-all"
                        >
                          {src.title}
                          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setSources((prev) => prev.filter((_, i) => i !== index))
                          }
                          aria-label={`Remove source ${src.title}`}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      {src.notes && (
                        <p className="mt-1 text-slate-500">{src.notes}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-4">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isReviewed}
                  onChange={(e) => setIsReviewed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <span className="text-xs leading-relaxed text-slate-700">
                  <strong className="block text-slate-900">Research verified</strong>
                  Confirm facts and sources have been reviewed before scripting.
                </span>
              </label>

              <Button type="submit" isLoading={isSaving} className="w-full">
                <Save className="h-4 w-4" aria-hidden="true" />
                Save Brief & Research
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </form>
  );
}

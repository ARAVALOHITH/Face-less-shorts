import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Code2,
  Copy,
  Download,
  Plus,
  Redo2,
  Save,
  Trash2,
  Undo2,
  Wand2,
} from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import { getApiErrorMessage } from '../../services/apiClient';
import { CaptionChunkEditor } from './CaptionChunkEditor';
import { ScriptVersionHistory } from './ScriptVersionHistory';
import {
  KOKORO_VOICES,
  MUSIC_TRACKS,
  VIDEO_STYLES,
  computeScriptMetrics,
  groupLinesIntoSentences,
  toExportScriptJson,
} from './scriptConstants';
import {
  activateScriptVersion,
  createScriptVersion,
  fetchScriptVersions,
  restoreScriptVersion,
} from './scriptsService';

function createInitialDraft(content, brief) {
  const defaultStyle = VIDEO_STYLES['deep-dive'];
  return {
    styleId: 'deep-dive',
    notes: '',
    shotPlan: [],
    script: {
      title: content?.title || 'Untitled Short',
      voice: defaultStyle.defaults.voice,
      speed: defaultStyle.defaults.speed,
      lead: defaultStyle.defaults.lead,
      outro: defaultStyle.defaults.outro,
      gap: defaultStyle.defaults.gap,
      music: defaultStyle.defaults.music,
      sources: (brief?.sources ?? []).map((s) => `${s.title} (${s.url})`),
      lines: [
        {
          text: brief?.hook || 'What happens if you try this today?',
          caps: '',
          gap: null,
          break: false,
          sceneNote: '',
        },
      ],
    },
  };
}

function versionToDraft(ver) {
  return {
    styleId: ver.styleId,
    notes: '',
    shotPlan: ver.shotPlan ?? [],
    script: {
      title: ver.script.title,
      voice: ver.script.voice,
      speed: ver.script.speed,
      lead: ver.script.lead,
      outro: ver.script.outro,
      gap: ver.script.gap,
      music: ver.script.music,
      sources: ver.script.sources ?? [],
      lines: (ver.script.lines ?? []).map((ln) => ({
        text: ln.text,
        caps: ln.caps ?? '',
        gap: ln.gap ?? null,
        break: Boolean(ln.break),
        sceneNote: ln.sceneNote ?? '',
      })),
    },
  };
}

export function ScriptStudio({ content, brief }) {
  const [versions, setVersions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [past, setPast] = useState([]);
  const [draft, setDraft] = useState(() => createInitialDraft(content, brief));
  const [future, setFuture] = useState([]);
  const [isDirty, setIsDirty] = useState(false);

  const [newSource, setNewSource] = useState('');
  const [showShotPlan, setShowShotPlan] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [busyVersionId, setBusyVersionId] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const commitDraft = useCallback((updater) => {
    setDraft((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      setPast((p) => [...p.slice(-29), prev]);
      setFuture([]);
      setIsDirty(true);
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setDraft((current) => {
        setFuture((f) => [current, ...f]);
        return previous;
      });
      setIsDirty(true);
      return prevPast.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      setDraft((current) => {
        setPast((p) => [...p, current]);
        return next;
      });
      setIsDirty(true);
      return prevFuture.slice(1);
    });
  }, []);

  const loadVersions = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      const data = await fetchScriptVersions(content.id);
      const list = data.versions ?? [];
      setVersions(list);
      const active = list.find((v) => v.isActive) ?? list[0];
      if (active) {
        setDraft(versionToDraft(active));
        setPast([]);
        setFuture([]);
        setIsDirty(false);
      }
    } catch (err) {
      setLoadError(getApiErrorMessage(err, 'Unable to load script versions.'));
    } finally {
      setIsLoading(false);
    }
  }, [content.id]);

  useEffect(() => {
    loadVersions();
  }, [loadVersions]);

  // Unsaved-changes browser protection
  useEffect(() => {
    if (!isDirty) return;
    function handleBeforeUnload(event) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const handleSaveVersion = useCallback(async () => {
    if (isSaving) return;
    setFeedback({ type: '', text: '' });
    setIsSaving(true);
    try {
      const payload = {
        styleId: draft.styleId,
        notes: draft.notes?.trim() || '',
        shotPlan: draft.shotPlan ?? [],
        script: {
          ...draft.script,
          title: draft.script.title.trim(),
          speed: Number(draft.script.speed),
          lead: Number(draft.script.lead),
          outro: Number(draft.script.outro),
          gap: Number(draft.script.gap),
          lines: draft.script.lines.map((ln) => ({
            text: ln.text.trim(),
            caps: ln.caps?.trim() || '',
            gap:
              ln.gap === '' || ln.gap === null || ln.gap === undefined
                ? null
                : Number(ln.gap),
            break: Boolean(ln.break),
            sceneNote: ln.sceneNote?.trim() || '',
          })),
        },
      };
      const saved = await createScriptVersion(content.id, payload);
      setIsDirty(false);
      setDraft((prev) => ({ ...prev, notes: '' }));
      setFeedback({
        type: 'success',
        text: `Saved immutable version v${saved.versionNumber} (now active).`,
      });
      await loadVersions();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getApiErrorMessage(err, 'Unable to save script version.'),
      });
    } finally {
      setIsSaving(false);
    }
  }, [isSaving, draft, content.id, loadVersions]);

  // Keyboard shortcuts: Ctrl+S, Ctrl+Z, Ctrl+Shift+Z / Ctrl+Y
  useEffect(() => {
    function handleKeyDown(event) {
      const isMod = event.ctrlKey || event.metaKey;
      if (!isMod) return;
      const key = event.key.toLowerCase();

      if (key === 's') {
        event.preventDefault();
        handleSaveVersion();
      } else if (key === 'z' && event.shiftKey) {
        event.preventDefault();
        handleRedo();
      } else if (key === 'z' && !['INPUT', 'TEXTAREA'].includes(event.target.tagName)) {
        event.preventDefault();
        handleUndo();
      } else if (key === 'y' && !['INPUT', 'TEXTAREA'].includes(event.target.tagName)) {
        event.preventDefault();
        handleRedo();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSaveVersion, handleUndo, handleRedo]);

  const metrics = useMemo(
    () => computeScriptMetrics(draft.script),
    [draft.script]
  );
  const sentenceGroups = useMemo(
    () => groupLinesIntoSentences(draft.script.lines),
    [draft.script.lines]
  );

  const lineToSentenceNum = useMemo(() => {
    const map = new Map();
    sentenceGroups.forEach((group, gIdx) => {
      group.forEach((lineIdx) => map.set(lineIdx, gIdx + 1));
    });
    return map;
  }, [sentenceGroups]);

  const exportJsonText = useMemo(
    () => JSON.stringify(toExportScriptJson(draft.script), null, 2),
    [draft.script]
  );

  function updateScriptField(field, value) {
    commitDraft((prev) => ({
      ...prev,
      script: { ...prev.script, [field]: value },
    }));
  }

  function updateLine(index, patch) {
    commitDraft((prev) => ({
      ...prev,
      script: {
        ...prev.script,
        lines: prev.script.lines.map((ln, idx) =>
          idx === index ? { ...ln, ...patch } : ln
        ),
      },
    }));
  }

  function addLine() {
    commitDraft((prev) => ({
      ...prev,
      script: {
        ...prev.script,
        lines: [
          ...prev.script.lines,
          { text: '', caps: '', gap: null, break: false, sceneNote: '' },
        ],
      },
    }));
  }

  function duplicateLine(index) {
    commitDraft((prev) => {
      const nextLines = [...prev.script.lines];
      nextLines.splice(index + 1, 0, { ...nextLines[index] });
      return { ...prev, script: { ...prev.script, lines: nextLines } };
    });
  }

  function moveLine(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= draft.script.lines.length) return;
    commitDraft((prev) => {
      const nextLines = [...prev.script.lines];
      [nextLines[index], nextLines[target]] = [nextLines[target], nextLines[index]];
      return { ...prev, script: { ...prev.script, lines: nextLines } };
    });
  }

  function removeLine(index) {
    if (draft.script.lines.length <= 1) return;
    commitDraft((prev) => ({
      ...prev,
      script: {
        ...prev.script,
        lines: prev.script.lines.filter((_, idx) => idx !== index),
      },
    }));
  }

  function applyStyleDefaults() {
    const style = VIDEO_STYLES[draft.styleId];
    if (!style) return;
    commitDraft((prev) => ({
      ...prev,
      script: {
        ...prev.script,
        ...style.defaults,
      },
    }));
  }

  function importBriefSources() {
    const briefSources = (brief?.sources ?? []).map((s) => `${s.title} (${s.url})`);
    if (briefSources.length === 0) return;
    commitDraft((prev) => ({
      ...prev,
      script: {
        ...prev.script,
        sources: [...new Set([...(prev.script.sources ?? []), ...briefSources])],
      },
    }));
  }

  function handleDownloadJson() {
    const blob = new Blob([exportJsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'script.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleActivate(versionId) {
    setBusyVersionId(versionId);
    setFeedback({ type: '', text: '' });
    try {
      const activated = await activateScriptVersion(content.id, versionId);
      setFeedback({
        type: 'success',
        text: `Switched active script to v${activated.versionNumber}.`,
      });
      await loadVersions();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getApiErrorMessage(err, 'Unable to activate version.'),
      });
    } finally {
      setBusyVersionId('');
    }
  }

  async function handleRestore(versionId) {
    setBusyVersionId(versionId);
    setFeedback({ type: '', text: '' });
    try {
      const restored = await restoreScriptVersion(content.id, versionId);
      setFeedback({
        type: 'success',
        text: `Restored as new immutable version v${restored.versionNumber}.`,
      });
      await loadVersions();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getApiErrorMessage(err, 'Unable to restore version.'),
      });
    } finally {
      setBusyVersionId('');
    }
  }

  if (isLoading) {
    return <Skeleton className="h-96 w-full rounded-xl" />;
  }

  if (loadError) {
    return (
      <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
        {loadError}
      </div>
    );
  }

  const activeStyle = VIDEO_STYLES[draft.styleId] ?? VIDEO_STYLES['deep-dive'];

  return (
    <div className="space-y-6">
      {/* Studio Toolbar & Live Metrics */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-semibold text-slate-800">
            {metrics.wordCount} words
          </span>
          <span className="text-slate-300">|</span>
          <span className="text-slate-600">
            {metrics.sentenceCount} sentences · {draft.script.lines.length} cuts
          </span>
          <span className="text-slate-300">|</span>
          <span
            className="font-medium text-indigo-700"
            title="Approximate duration using sentence-level pauses. Actual duration comes from generated audio."
          >
            ~{metrics.estimatedDurationSec}s est. (approx.)
          </span>
          {isDirty && <Badge tone="amber">Unsaved changes</Badge>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleUndo}
            disabled={past.length === 0}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleRedo}
            disabled={future.length === 0}
            title="Redo (Ctrl+Shift+Z)"
            aria-label="Redo"
          >
            <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPreviewOpen(true)}
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            script.json
          </Button>
          <Button
            size="sm"
            isLoading={isSaving}
            onClick={handleSaveVersion}
            title="Save new immutable version (Ctrl+S)"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            Save New Version
          </Button>
        </div>
      </div>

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
        {/* Main Editor (8 cols) */}
        <div className="space-y-6 lg:col-span-8">
          {/* Style, Voice & Timing */}
          <Card>
            <CardHeader>
              <CardTitle subtitle={`${activeStyle.engine} · ${activeStyle.fps} fps · 9:16`}>
                Style, Voice & Timing
              </CardTitle>
              <Button variant="secondary" size="sm" onClick={applyStyleDefaults}>
                <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                Apply Style Defaults
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="script-style" className="block text-xs font-medium text-slate-700">
                    Video Style
                  </label>
                  <select
                    id="script-style"
                    value={draft.styleId}
                    onChange={(e) =>
                      commitDraft((prev) => ({ ...prev, styleId: e.target.value }))
                    }
                    className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900"
                  >
                    {Object.values(VIDEO_STYLES).map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500">{activeStyle.summary}</p>
                </div>

                <div>
                  <label htmlFor="script-title" className="block text-xs font-medium text-slate-700">
                    Script Title
                  </label>
                  <input
                    id="script-title"
                    type="text"
                    value={draft.script.title}
                    onChange={(e) => updateScriptField('title', e.target.value)}
                    className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="script-voice" className="block text-xs font-medium text-slate-700">
                    Kokoro Voice
                  </label>
                  <select
                    id="script-voice"
                    value={draft.script.voice}
                    onChange={(e) => updateScriptField('voice', e.target.value)}
                    className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                  >
                    {KOKORO_VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="script-speed" className="block text-xs font-medium text-slate-700">
                    Speed ({draft.script.speed}x)
                  </label>
                  <input
                    id="script-speed"
                    type="number"
                    min="0.5"
                    max="2.0"
                    step="0.05"
                    value={draft.script.speed}
                    onChange={(e) => updateScriptField('speed', e.target.value)}
                    className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label htmlFor="script-music" className="block text-xs font-medium text-slate-700">
                    Music Bed
                  </label>
                  <select
                    id="script-music"
                    value={draft.script.music}
                    onChange={(e) => updateScriptField('music', e.target.value)}
                    className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
                  >
                    {MUSIC_TRACKS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="script-lead" className="block text-xs font-medium text-slate-700">
                    Lead (s)
                  </label>
                  <input
                    id="script-lead"
                    type="number"
                    min="0"
                    max="5"
                    step="0.05"
                    value={draft.script.lead}
                    onChange={(e) => updateScriptField('lead', e.target.value)}
                    className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="script-gap" className="block text-xs font-medium text-slate-700">
                    Sentence Gap (s)
                  </label>
                  <input
                    id="script-gap"
                    type="number"
                    min="0"
                    max="3"
                    step="0.02"
                    value={draft.script.gap}
                    onChange={(e) => updateScriptField('gap', e.target.value)}
                    className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="script-outro" className="block text-xs font-medium text-slate-700">
                    Outro (s)
                  </label>
                  <input
                    id="script-outro"
                    type="number"
                    min="0"
                    max="5"
                    step="0.05"
                    value={draft.script.outro}
                    onChange={(e) => updateScriptField('outro', e.target.value)}
                    className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Narration Lines & Caption Editor */}
          <Card>
            <CardHeader>
              <CardTitle subtitle="Each line = 1 visual cut. Lines are grouped into full sentences for voiceover.">
                Narration & Captions ({draft.script.lines.length}/60)
              </CardTitle>
              <Button variant="secondary" size="sm" onClick={addLine}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Cut Line
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {draft.script.lines.map((line, index) => (
                <div
                  key={index}
                  className="space-y-3 rounded-xl border border-slate-200/90 bg-slate-50/50 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-800">
                        Cut #{index + 1}
                      </span>
                      <Badge tone="slate">
                        Sentence {lineToSentenceNum.get(index) ?? 1}
                      </Badge>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => moveLine(index, -1)}
                        disabled={index === 0}
                        aria-label={`Move cut ${index + 1} up`}
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => moveLine(index, 1)}
                        disabled={index === draft.script.lines.length - 1}
                        aria-label={`Move cut ${index + 1} down`}
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => duplicateLine(index)}
                        aria-label={`Duplicate cut ${index + 1}`}
                        title="Duplicate line"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeLine(index)}
                        disabled={draft.script.lines.length <= 1}
                        aria-label={`Remove cut ${index + 1}`}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    maxLength={400}
                    value={line.text}
                    onChange={(e) => updateLine(index, { text: e.target.value })}
                    placeholder="Spoken narration for this cut..."
                    aria-label={`Cut ${index + 1} narration`}
                    className="block w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
                  />

                  <CaptionChunkEditor
                    styleId={draft.styleId}
                    value={line.caps}
                    lineText={line.text}
                    onChange={(caps) => updateLine(index, { caps })}
                  />

                  <div className="grid grid-cols-1 gap-3 border-t border-slate-200/70 pt-3 sm:grid-cols-12">
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-medium text-slate-500">
                        Line Gap Override (s)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="3"
                        step="0.05"
                        value={line.gap ?? ''}
                        onChange={(e) =>
                          updateLine(index, {
                            gap: e.target.value === '' ? null : e.target.value,
                          })
                        }
                        placeholder="Default"
                        className="mt-1 block h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                      />
                    </div>
                    <div className="flex items-end pb-1.5 sm:col-span-3">
                      <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(line.break)}
                          onChange={(e) =>
                            updateLine(index, { break: e.target.checked })
                          }
                          className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                        />
                        Force sentence end
                      </label>
                    </div>
                    <div className="sm:col-span-6">
                      <label className="block text-[11px] font-medium text-slate-500">
                        Internal Scene Note (excluded from script.json)
                      </label>
                      <input
                        type="text"
                        maxLength={300}
                        value={line.sceneNote || ''}
                        onChange={(e) =>
                          updateLine(index, { sceneNote: e.target.value })
                        }
                        placeholder="Camera/prop idea for this cut..."
                        className="mt-1 block h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Separate Shot Plan (Future Rendering Worker Contract) */}
          <Card>
            <CardHeader>
              <CardTitle subtitle="Structured scene plan stored separately from script.json">
                Shot Plan ({draft.shotPlan.length})
              </CardTitle>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowShotPlan((prev) => !prev)}
              >
                {showShotPlan ? 'Hide Shot Plan' : 'Edit Shot Plan'}
              </Button>
            </CardHeader>
            {showShotPlan && (
              <CardContent className="space-y-3">
                {draft.shotPlan.map((shot, sIdx) => (
                  <div
                    key={sIdx}
                    className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 p-3 text-xs sm:grid-cols-12"
                  >
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-slate-500">Cut #</label>
                      <input
                        type="number"
                        min="1"
                        max={draft.script.lines.length}
                        value={shot.lineIndex + 1}
                        onChange={(e) =>
                          commitDraft((prev) => ({
                            ...prev,
                            shotPlan: prev.shotPlan.map((it, i) =>
                              i === sIdx
                                ? { ...it, lineIndex: Math.max(0, Number(e.target.value) - 1) }
                                : it
                            ),
                          }))
                        }
                        className="mt-1 h-8 w-full rounded-md border border-slate-200 px-2"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] text-slate-500">Visual Description</label>
                      <input
                        type="text"
                        value={shot.visualDescription}
                        onChange={(e) =>
                          commitDraft((prev) => ({
                            ...prev,
                            shotPlan: prev.shotPlan.map((it, i) =>
                              i === sIdx ? { ...it, visualDescription: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder="What appears on screen..."
                        className="mt-1 h-8 w-full rounded-md border border-slate-200 px-2"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] text-slate-500">Camera Move</label>
                      <input
                        type="text"
                        value={shot.cameraMove}
                        onChange={(e) =>
                          commitDraft((prev) => ({
                            ...prev,
                            shotPlan: prev.shotPlan.map((it, i) =>
                              i === sIdx ? { ...it, cameraMove: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder="push-in, orbit..."
                        className="mt-1 h-8 w-full rounded-md border border-slate-200 px-2"
                      />
                    </div>
                    <div className="flex items-end justify-end sm:col-span-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          commitDraft((prev) => ({
                            ...prev,
                            shotPlan: prev.shotPlan.filter((_, i) => i !== sIdx),
                          }))
                        }
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                ))}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    commitDraft((prev) => ({
                      ...prev,
                      shotPlan: [
                        ...prev.shotPlan,
                        {
                          lineIndex: 0,
                          visualDescription: '',
                          cameraMove: '',
                          cueWord: '',
                          transition: 'cut',
                        },
                      ],
                    }))
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Shot Entry
                </Button>
              </CardContent>
            )}
          </Card>
        </div>

        {/* Right Sidebar: Version Note, Sources & Version History (4 cols) */}
        <div className="space-y-6 lg:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle subtitle="Optional note for this saved version">
                Version Note
              </CardTitle>
            </CardHeader>
            <CardContent>
              <input
                type="text"
                maxLength={300}
                value={draft.notes}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, notes: e.target.value }))
                }
                placeholder="e.g. Tightened hook & added pause"
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle subtitle="Fact citations embedded in script.json">
                Sources ({draft.script.sources.length})
              </CardTitle>
              {(brief?.sources?.length ?? 0) > 0 && (
                <Button variant="ghost" size="sm" onClick={importBriefSources}>
                  Import Brief
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={500}
                  value={newSource}
                  onChange={(e) => setNewSource(e.target.value)}
                  placeholder="Citation text or URL..."
                  className="h-8 flex-1 rounded-lg border border-slate-200 px-2.5 text-xs"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const trimmed = newSource.trim();
                    if (!trimmed) return;
                    updateScriptField('sources', [
                      ...new Set([...draft.script.sources, trimmed]),
                    ]);
                    setNewSource('');
                  }}
                >
                  Add
                </Button>
              </div>
              {draft.script.sources.length > 0 && (
                <ul className="space-y-1.5 text-xs text-slate-600">
                  {draft.script.sources.map((src, idx) => (
                    <li
                      key={`${src}-${idx}`}
                      className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 p-2"
                    >
                      <span className="break-all">{src}</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateScriptField(
                            'sources',
                            draft.script.sources.filter((_, i) => i !== idx)
                          )
                        }
                        aria-label="Remove source"
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <ScriptVersionHistory
            versions={versions}
            onActivate={handleActivate}
            onRestore={handleRestore}
            busyVersionId={busyVersionId}
          />
        </div>
      </div>

      {/* script.json Preview & Export Modal */}
      <Modal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="script.json Render Contract Preview"
        subtitle="Exact faceless-shorts compatible JSON (excludes internal sceneNote and shotPlan)"
      >
        <div className="space-y-4">
          <pre className="max-h-96 overflow-auto rounded-xl bg-slate-950 p-4 text-xs leading-relaxed text-slate-100">
            {exportJsonText}
          </pre>
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setPreviewOpen(false)}>
              Close
            </Button>
            <Button onClick={handleDownloadJson}>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download script.json
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

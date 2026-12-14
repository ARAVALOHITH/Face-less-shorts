export const KOKORO_VOICES = [
  { id: 'am_michael', label: 'US Male — Steady Explainer (am_michael)' },
  { id: 'am_puck', label: 'US Male — Lively & Playful (am_puck)' },
  { id: 'am_fenrir', label: 'US Male — Deeper (am_fenrir)' },
  { id: 'am_onyx', label: 'US Male — Low & Calm (am_onyx)' },
  { id: 'af_heart', label: 'US Female — Warm (af_heart)' },
  { id: 'af_bella', label: 'US Female — Bright (af_bella)' },
  { id: 'af_nicole', label: 'US Female — Soft & Close (af_nicole)' },
  { id: 'bm_george', label: 'UK Male — Documentary (bm_george)' },
  { id: 'bm_fable', label: 'UK Male — Storyteller (bm_fable)' },
  { id: 'bf_emma', label: 'UK Female — Calm (bf_emma)' },
];

export const KOKORO_VOICE_IDS = KOKORO_VOICES.map((v) => v.id);

export const MUSIC_TRACKS = ['bed', 'tension', 'bounce', 'none'];

export const VIDEO_STYLES = {
  'deep-dive': {
    id: 'deep-dive',
    name: 'Deep Dive 3D',
    engine: 'three.js (3D)',
    fps: 24,
    aspect: '9:16',
    defaults: { voice: 'am_michael', speed: 1.0, lead: 0.35, outro: 1.0, gap: 0.26, music: 'tension' },
    captionRules: {
      supportsHighlight: true,
      highlightColor: '#FFD43B',
      caseMode: 'sentence',
      maxWordsPerChunk: 3,
    },
  },
  'night-file': {
    id: 'night-file',
    name: 'Night File 3D',
    engine: 'three.js (3D)',
    fps: 24,
    aspect: '9:16',
    defaults: { voice: 'am_onyx', speed: 0.95, lead: 0.6, outro: 1.4, gap: 0.42, music: 'tension' },
    captionRules: {
      supportsHighlight: true,
      highlightColor: '#EF4444',
      caseMode: 'sentence',
      maxWordsPerChunk: 5,
    },
  },
  'inside-out': {
    id: 'inside-out',
    name: 'Inside Out',
    engine: '2D Canvas',
    fps: 30,
    aspect: '9:16',
    defaults: { voice: 'am_michael', speed: 1.0, lead: 0.4, outro: 0.9, gap: 0.28, music: 'bed' },
    captionRules: {
      supportsHighlight: true,
      highlightColor: '#FFD43B',
      caseMode: 'upper',
      maxWordsPerChunk: 3,
    },
  },
  'stick-story': {
    id: 'stick-story',
    name: 'Stick Story',
    engine: '2D Canvas',
    fps: 30,
    aspect: '9:16',
    defaults: { voice: 'am_puck', speed: 1.0, lead: 0.35, outro: 1.0, gap: 0.26, music: 'bed' },
    captionRules: {
      supportsHighlight: true,
      highlightColor: '#F59E0B',
      caseMode: 'sentence',
      maxWordsPerChunk: 4,
    },
  },
  'paper-atlas': {
    id: 'paper-atlas',
    name: 'Paper Atlas',
    engine: '2D Canvas',
    fps: 30,
    aspect: '9:16',
    defaults: { voice: 'bm_george', speed: 1.0, lead: 0.35, outro: 1.0, gap: 0.26, music: 'tension' },
    captionRules: {
      supportsHighlight: true,
      highlightColor: '#DC2626',
      caseMode: 'sentence',
      maxWordsPerChunk: 4,
    },
  },
  'tall-tale': {
    id: 'tall-tale',
    name: 'Tall Tale 3D',
    engine: '2D-in-3D (three.js)',
    fps: 24,
    aspect: '9:16',
    defaults: { voice: 'am_michael', speed: 1.05, lead: 0.3, outro: 1.2, gap: 0.18, music: 'bounce' },
    captionRules: {
      supportsHighlight: false,
      highlightColor: null,
      caseMode: 'sentence',
      maxWordsPerChunk: 2,
    },
  },
};

export const VIDEO_STYLE_IDS = Object.keys(VIDEO_STYLES);

const SENTENCE_END_REGEX = /[.?!]["')]*$/;

/**
 * Groups visual-cut lines into whole spoken sentences matching voice.py.
 */
export function groupLinesIntoSentences(lines = []) {
  const groups = [];
  let current = [];

  for (let i = 0; i < lines.length; i += 1) {
    current.push(i);
    const text = (lines[i]?.text ?? '').trim();
    if (
      SENTENCE_END_REGEX.test(text) ||
      Boolean(lines[i]?.break) ||
      i === lines.length - 1
    ) {
      groups.push(current);
      current = [];
    }
  }

  return groups;
}

/**
 * Computes approximate duration using sentence-level pauses (not per-line pauses).
 * Actual duration comes from generated audio in a later phase.
 */
export function computeScriptMetrics(script) {
  const lines = script?.lines ?? [];
  const words = lines
    .map((ln) => (ln.text ?? '').trim())
    .filter(Boolean)
    .join(' ')
    .split(/\s+/)
    .filter(Boolean);

  const wordCount = words.length;
  const groups = groupLinesIntoSentences(lines);
  const sentenceCount = groups.length;

  const speed = Number(script?.speed ?? 1.0);
  const lead = Number(script?.lead ?? 0.35);
  const outro = Number(script?.outro ?? 1.0);
  const defaultGap = Number(script?.gap ?? 0.26);

  let sentencePausesSec = 0;
  for (const group of groups) {
    const lastLine = lines[group[group.length - 1]];
    const gapVal =
      lastLine?.gap !== null && lastLine?.gap !== undefined
        ? Number(lastLine.gap)
        : defaultGap;
    sentencePausesSec += gapVal;
  }

  const speechSec = (wordCount / (150 * speed)) * 60;
  const estimatedDurationSec = Number(
    (lead + outro + speechSec + sentencePausesSec).toFixed(1)
  );

  return {
    wordCount,
    sentenceCount,
    estimatedDurationSec,
  };
}

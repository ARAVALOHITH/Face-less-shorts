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

export const MUSIC_TRACKS = [
  { id: 'bed', label: 'Background Bed (bed)' },
  { id: 'tension', label: 'Tension Drone (tension)' },
  { id: 'bounce', label: 'Light Comedy Bounce (bounce)' },
  { id: 'none', label: 'No Music (none)' },
];

export const VIDEO_STYLES = {
  'deep-dive': {
    id: 'deep-dive',
    name: 'Deep Dive 3D',
    engine: 'three.js (3D)',
    fps: 24,
    summary: 'Zack D. Films-like 3D explainers with x-ray cutaways and shallow focus.',
    defaults: { voice: 'am_michael', speed: 1.0, lead: 0.35, outro: 1.0, gap: 0.26, music: 'tension' },
    captionRules: {
      supportsHighlight: true,
      highlightColor: '#FFD43B',
      caseMode: 'sentence',
      guidance: 'Sentence case, 1–3 words per chunk, yellow *highlight.',
    },
  },
  'night-file': {
    id: 'night-file',
    name: 'Night File 3D',
    engine: 'three.js (3D)',
    fps: 24,
    summary: 'Dark investigative mysteries with red-lit subjects and case-file inserts.',
    defaults: { voice: 'am_onyx', speed: 0.95, lead: 0.6, outro: 1.4, gap: 0.42, music: 'tension' },
    captionRules: {
      supportsHighlight: true,
      highlightColor: '#EF4444',
      caseMode: 'sentence',
      guidance: 'FreeMono typewriter, sentence case, 2–5 words/chunk, red *highlight.',
    },
  },
  'inside-out': {
    id: 'inside-out',
    name: 'Inside Out',
    engine: '2D Canvas',
    fps: 30,
    summary: 'Flat 2D vector x-ray explainers with punchy cuts and bold captions.',
    defaults: { voice: 'am_michael', speed: 1.0, lead: 0.4, outro: 0.9, gap: 0.28, music: 'bed' },
    captionRules: {
      supportsHighlight: true,
      highlightColor: '#FFD43B',
      caseMode: 'upper',
      guidance: 'ALL CAPS, 1–3 words per chunk, yellow *highlight.',
    },
  },
  'stick-story': {
    id: 'stick-story',
    name: 'Stick Story',
    engine: '2D Canvas',
    fps: 30,
    summary: 'Stick-figure survival & life-hack steps with gold step cards.',
    defaults: { voice: 'am_puck', speed: 1.0, lead: 0.35, outro: 1.0, gap: 0.26, music: 'bed' },
    captionRules: {
      supportsHighlight: true,
      highlightColor: '#F59E0B',
      caseMode: 'sentence',
      guidance: 'Sentence case on dark bar, 2–4 words/chunk, gold *highlight.',
    },
  },
  'paper-atlas': {
    id: 'paper-atlas',
    name: 'Paper Atlas',
    engine: '2D Canvas',
    fps: 30,
    summary: 'Cut-paper history on aged parchment with crimson routes and gold ribbons.',
    defaults: { voice: 'bm_george', speed: 1.0, lead: 0.35, outro: 1.0, gap: 0.26, music: 'tension' },
    captionRules: {
      supportsHighlight: true,
      highlightColor: '#DC2626',
      caseMode: 'sentence',
      guidance: 'Caladea serif on torn paper strip, 2–4 words/chunk, crimson *highlight.',
    },
  },
  'tall-tale': {
    id: 'tall-tale',
    name: 'Tall Tale 3D',
    engine: '2D-in-3D (three.js)',
    fps: 24,
    summary: '2D cartoon people in a sunny 3D town with one-word-at-a-time captions.',
    defaults: { voice: 'am_michael', speed: 1.05, lead: 0.3, outro: 1.2, gap: 0.18, music: 'bounce' },
    captionRules: {
      supportsHighlight: false,
      highlightColor: null,
      caseMode: 'sentence',
      guidance: 'Optional caps; one word at a time without * color highlights.',
    },
  },
};

const SENTENCE_END_REGEX = /[.?!]["')]*$/;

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

  const speed = Number(script?.speed ?? 1.0) || 1.0;
  const lead = Number(script?.lead ?? 0.35);
  const outro = Number(script?.outro ?? 1.0);
  const defaultGap = Number(script?.gap ?? 0.26);

  let sentencePausesSec = 0;
  for (const group of groups) {
    const lastLine = lines[group[group.length - 1]];
    const gapVal =
      lastLine?.gap !== null && lastLine?.gap !== undefined && lastLine?.gap !== ''
        ? Number(lastLine.gap)
        : defaultGap;
    sentencePausesSec += gapVal;
  }

  const speechSec = (wordCount / (150 * speed)) * 60;
  const estimatedDurationSec = Number(
    (lead + outro + speechSec + sentencePausesSec).toFixed(1)
  );

  return { wordCount, sentenceCount, estimatedDurationSec };
}

export function toExportScriptJson(script) {
  return {
    title: script.title,
    voice: script.voice,
    speed: Number(script.speed),
    lead: Number(script.lead),
    outro: Number(script.outro),
    gap: Number(script.gap),
    music: script.music,
    sources: script.sources ?? [],
    lines: (script.lines ?? []).map((ln) => {
      const out = { text: ln.text };
      if (ln.caps) out.caps = ln.caps;
      if (ln.gap !== null && ln.gap !== undefined && ln.gap !== '') {
        out.gap = Number(ln.gap);
      }
      if (ln.break) out.break = true;
      return out;
    }),
  };
}

import { Sparkles } from 'lucide-react';
import { VIDEO_STYLES } from './scriptConstants';

function renderStyledTokens(chunk, style) {
  const tokens = chunk.trim().split(/\s+/).filter(Boolean);
  return tokens.map((tok, idx) => {
    const isHighlight = style.captionRules.supportsHighlight && tok.startsWith('*');
    const cleanWord = isHighlight ? tok.slice(1) : tok;
    return (
      <span
        key={`${cleanWord}-${idx}`}
        style={isHighlight ? { color: style.captionRules.highlightColor } : undefined}
        className={isHighlight ? 'font-extrabold' : undefined}
      >
        {cleanWord}
        {idx < tokens.length - 1 ? ' ' : ''}
      </span>
    );
  });
}

export function CaptionChunkEditor({
  styleId,
  value = '',
  lineText = '',
  onChange,
}) {
  const style = VIDEO_STYLES[styleId] ?? VIDEO_STYLES['deep-dive'];
  const supportsHighlight = style.captionRules.supportsHighlight;
  const isUpper = style.captionRules.caseMode === 'upper';

  const rawChunks = value
    ? value.split('|').map((c) => c.trim()).filter(Boolean)
    : [];

  function handleAutoFromText() {
    const base = isUpper ? lineText.toUpperCase() : lineText;
    onChange(base);
  }

  function handleToggleWordHighlight(chunkIdx, wordIdx) {
    if (!supportsHighlight) return;
    const chunks = value.split('|');
    const targetChunk = chunks[chunkIdx];
    if (!targetChunk) return;
    const words = targetChunk.trim().split(/\s+/);
    const word = words[wordIdx];
    if (!word) return;
    words[wordIdx] = word.startsWith('*') ? word.slice(1) : `*${word}`;
    chunks[chunkIdx] = ` ${words.join(' ')} `;
    onChange(chunks.map((c) => c.trim()).join(' | '));
  }

  const previewContainerClass =
    styleId === 'paper-atlas'
      ? 'bg-amber-50 text-slate-900 border border-amber-200 font-serif'
      : styleId === 'night-file'
        ? 'bg-slate-950 text-amber-50 font-mono'
        : styleId === 'inside-out'
          ? 'bg-slate-900 text-white uppercase tracking-wide font-extrabold'
          : 'bg-slate-900 text-white font-semibold';

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-slate-500">
          Captions ({style.captionRules.guidance})
        </span>
        <div className="flex items-center gap-2">
          {isUpper && value && value !== value.toUpperCase() && (
            <button
              type="button"
              onClick={() => onChange(value.toUpperCase())}
              className="text-[11px] font-medium text-amber-700 hover:underline cursor-pointer"
            >
              Convert to ALL CAPS
            </button>
          )}
          {!value && lineText && (
            <button
              type="button"
              onClick={handleAutoFromText}
              className="text-[11px] font-medium text-indigo-600 hover:underline cursor-pointer"
            >
              Copy from line text
            </button>
          )}
        </div>
      </div>

      <input
        type="text"
        maxLength={400}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={
          supportsHighlight
            ? 'Chunk 1 *highlight | Chunk 2'
            : 'Optional: Chunk 1 | Chunk 2 (no * highlights)'
        }
        aria-label="Caption chunks"
        className="block h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
      />

      {!supportsHighlight && value.includes('*') && (
        <p className="text-[11px] font-medium text-rose-600">
          {style.name} does not support * highlight markers. Remove * characters.
        </p>
      )}

      {isUpper && value && value !== value.toUpperCase() && (
        <p className="text-[11px] font-medium text-amber-700">
          {style.name} requires ALL CAPS captions.
        </p>
      )}

      {rawChunks.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {rawChunks.map((chunk, cIdx) => (
            <div
              key={`${cIdx}-${chunk}`}
              className={`inline-flex flex-wrap items-center gap-1 rounded-md px-2.5 py-1 text-xs ${previewContainerClass}`}
            >
              {supportsHighlight ? (
                chunk
                  .trim()
                  .split(/\s+/)
                  .map((w, wIdx) => {
                    const highlighted = w.startsWith('*');
                    return (
                      <button
                        key={`${wIdx}-${w}`}
                        type="button"
                        onClick={() => handleToggleWordHighlight(cIdx, wIdx)}
                        title="Click word to toggle *highlight"
                        className="hover:underline cursor-pointer"
                        style={
                          highlighted
                            ? { color: style.captionRules.highlightColor }
                            : undefined
                        }
                      >
                        {highlighted ? w.slice(1) : w}
                      </button>
                    );
                  })
              ) : (
                <span>{renderStyledTokens(chunk, style)}</span>
              )}
            </div>
          ))}
          {supportsHighlight && (
            <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Click preview word to toggle highlight
            </span>
          )}
        </div>
      )}
    </div>
  );
}

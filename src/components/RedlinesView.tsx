import { useMemo, useState } from 'react';
import { Check, Copy, Loader2, RefreshCw, X } from 'lucide-react';
import type { Chapter, LineEditSuggestion } from '../types';
import PacingArcChart from './PacingArcChart';

interface RedlinesViewProps {
  chapter: Chapter;
  isAnalyzing: boolean;
  onRunAnalysis: () => void;
  onAcceptEdit: (edit: LineEditSuggestion) => void;
  onDismissEdit: (editId: string) => void;
  onAcceptAllPending: () => void;
  onApplyOpeningHook: (revisedOpening: string) => void;
  onApplyClosingBeat: (revisedEnding: string) => void;
}

type FilterKey = 'all' | 'pending' | 'essential' | 'accepted';

export default function RedlinesView({
  chapter,
  isAnalyzing,
  onRunAnalysis,
  onAcceptEdit,
  onDismissEdit,
  onAcceptAllPending,
  onApplyOpeningHook,
  onApplyClosingBeat,
}: RedlinesViewProps) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const analysis = chapter.analysis;

  const filteredEdits = useMemo(() => {
    if (!analysis) return [];
    return analysis.lineEdits.filter((e) => {
      if (filter === 'pending') return e.status !== 'accepted' && e.status !== 'dismissed';
      if (filter === 'essential') return e.severity === 'essential';
      if (filter === 'accepted') return e.status === 'accepted';
      return true;
    });
  }, [analysis, filter]);

  const pendingCount = useMemo(() => {
    if (!analysis) return 0;
    return analysis.lineEdits.filter((e) => e.status !== 'accepted' && e.status !== 'dismissed').length;
  }, [analysis]);

  const acceptedCount = useMemo(() => {
    if (!analysis) return 0;
    return analysis.lineEdits.filter((e) => e.status === 'accepted').length;
  }, [analysis]);

  function copySnippet(key: string, text: string) {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 1600);
  }

  if (isAnalyzing) {
    return (
      <div className="max-w-3xl mx-auto py-24 px-6 text-center">
        <Loader2 className="w-6 h-6 text-[#1D4ED8] animate-spin mx-auto mb-4" />
        <h2 className="font-serif text-2xl font-semibold text-[#18181B] mb-2">
          Reading &amp; Marking Up {chapter.title}
        </h2>
        <p className="text-sm text-[#52525B] max-w-md mx-auto leading-relaxed">
          Auditing the opening hook, tension curve, dialogue subtext, and line-level rhythm
          for surgical blue-pencil edits.
        </p>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="max-w-2xl mx-auto py-20 px-6 text-center">
        <h2 className="font-serif text-2xl font-semibold text-[#18181B] mb-3">
          No editorial markup yet for this chapter
        </h2>
        <p className="text-sm text-[#52525B] leading-relaxed mb-7">
          Run an editorial pass to receive a candid senior-editor letter, engagement rubric,
          tension curve, rewritten opening hook, and one-click line-level redlines.
        </p>
        <button
          type="button"
          onClick={onRunAnalysis}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors"
        >
          Analyze Chapter
        </button>
      </div>
    );
  }

  const scoreRows = [
    { label: 'Opening Hook', value: analysis.scores.hook },
    { label: 'Pacing & Flow', value: analysis.scores.pacing },
    { label: 'Voice & Style', value: analysis.scores.voice },
    { label: 'Clarity & Trim', value: analysis.scores.clarity },
    { label: 'Page-Turner Pull', value: analysis.scores.pageTurner },
  ];

  return (
    <div className="max-w-[1040px] mx-auto px-6 md:px-10 py-8 space-y-10">
      {/* Top verdict + memo header */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#E4E4E7]">
        <div>
          <p className="text-xs font-medium text-[#1D4ED8] mb-1.5">
            Editorial Letter · {chapter.title}
          </p>
          <h2 className="font-serif text-2xl md:text-3xl font-semibold text-[#18181B]">
            {analysis.verdict}
          </h2>
        </div>
        <button
          type="button"
          onClick={onRunAnalysis}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#52525B] bg-white border border-[#E4E4E7] hover:text-[#18181B] hover:bg-[#F4F4F5] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Re-run Pass
        </button>
      </div>

      {/* Letter memo + rubric */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 bg-white border border-[#E4E4E7] rounded-xl p-6 md:p-7 space-y-5">
          <div>
            <h3 className="text-xs font-semibold text-[#18181B] mb-1">What Already Works</h3>
            <p className="text-sm leading-relaxed text-[#3F3F46]">
              {analysis.executiveMemo.openingStrength}
            </p>
          </div>
          <div className="pt-4 border-t border-[#F4F4F5]">
            <h3 className="text-xs font-semibold text-[#18181B] mb-1">
              Biggest Bestseller Opportunity
            </h3>
            <p className="text-sm leading-relaxed text-[#3F3F46]">
              {analysis.executiveMemo.biggestOpportunity}
            </p>
          </div>
          <div className="pt-4 border-t border-[#F4F4F5] grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <h3 className="text-xs font-semibold text-[#18181B] mb-1">Voice &amp; Cadence</h3>
              <p className="text-sm leading-relaxed text-[#52525B]">
                {analysis.executiveMemo.voiceAssessment}
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-[#18181B] mb-1">Reader Drop-Off Risk</h3>
              <p className="text-sm leading-relaxed text-[#52525B]">
                {analysis.executiveMemo.readerRetentionRisk}
              </p>
            </div>
          </div>
        </div>

        {/* Quiet typographic editorial rubric */}
        <div className="lg:col-span-4 bg-white border border-[#E4E4E7] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-baseline justify-between mb-5 pb-4 border-b border-[#E4E4E7]">
              <span className="text-xs font-semibold text-[#18181B]">Editorial Index</span>
              <span className="font-mono text-2xl font-medium text-[#18181B] tabular-nums">
                {analysis.scores.overall}
                <span className="text-xs text-[#71717A]">/100</span>
              </span>
            </div>

            <div className="space-y-3.5">
              {scoreRows.map((row) => (
                <div key={row.label}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-[#52525B]">{row.label}</span>
                    <span className="font-mono text-[#18181B] tabular-nums">{row.value}</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#F4F4F5] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1D4ED8] rounded-full transition-all duration-300"
                      style={{ width: `${Math.max(0, Math.min(100, row.value))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-[#71717A] mt-6 leading-relaxed">
            Calibrated against commercial publishing standards: 55–74 rough draft · 75–87
            strong draft · 88+ ready to query.
          </p>
        </div>
      </div>

      {/* Interactive tension & pacing curve */}
      {analysis.pacingBeats.length > 0 && <PacingArcChart beats={analysis.pacingBeats} />}

      {/* Opening Hook & Closing Cliffhanger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E4E4E7] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-semibold text-[#18181B]">Stronger Opening Hook</h3>
              <button
                type="button"
                onClick={() => copySnippet('hook', analysis.openingHookRewrite.revisedOpening)}
                className="text-xs text-[#71717A] hover:text-[#18181B] inline-flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedId === 'hook' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="font-serif text-[15px] leading-[1.7] text-[#18181B] whitespace-pre-wrap mb-3">
              {analysis.openingHookRewrite.revisedOpening}
            </p>
            <p className="text-xs text-[#52525B] leading-relaxed">
              {analysis.openingHookRewrite.rationale}
            </p>
          </div>
          <div className="pt-4 mt-4 border-t border-[#F4F4F5]">
            <button
              type="button"
              onClick={() => onApplyOpeningHook(analysis.openingHookRewrite.revisedOpening)}
              className="text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] hover:underline"
            >
              Replace first paragraph with this hook
            </button>
          </div>
        </div>

        <div className="bg-white border border-[#E4E4E7] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-semibold text-[#18181B]">Sharper Closing Beat</h3>
              <button
                type="button"
                onClick={() => copySnippet('ending', analysis.closingCliffhanger.revisedEnding)}
                className="text-xs text-[#71717A] hover:text-[#18181B] inline-flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedId === 'ending' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="font-serif text-[15px] leading-[1.7] text-[#18181B] whitespace-pre-wrap mb-3">
              {analysis.closingCliffhanger.revisedEnding}
            </p>
            <p className="text-xs text-[#52525B] leading-relaxed">
              {analysis.closingCliffhanger.rationale}
            </p>
          </div>
          <div className="pt-4 mt-4 border-t border-[#F4F4F5]">
            <button
              type="button"
              onClick={() => onApplyClosingBeat(analysis.closingCliffhanger.revisedEnding)}
              className="text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] hover:underline"
            >
              Replace final paragraph with this beat
            </button>
          </div>
        </div>
      </div>

      {/* Line-level redlines */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#18181B]">
              Line-Level Redlines
            </h3>
            <p className="text-xs text-[#71717A] mt-0.5 font-mono tabular-nums">
              {analysis.lineEdits.length} notes · {acceptedCount} applied · {pendingCount} pending
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#E4E4E7]/60 rounded-lg">
              {([
                ['all', 'All'],
                ['pending', 'Pending'],
                ['essential', 'Essential'],
                ['accepted', 'Applied'],
              ] as Array<[FilterKey, string]>).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filter === key
                      ? 'bg-white text-[#18181B]'
                      : 'text-[#52525B] hover:text-[#18181B]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {pendingCount > 0 && (
              <button
                type="button"
                onClick={onAcceptAllPending}
                className="px-3.5 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Apply All Pending
              </button>
            )}
          </div>
        </div>

        <div className="space-y-4">
          {filteredEdits.length === 0 ? (
            <div className="bg-white border border-[#E4E4E7] rounded-xl p-8 text-center text-sm text-[#71717A]">
              No line edits match this filter.
            </div>
          ) : (
            filteredEdits.map((edit) => {
              const isAccepted = edit.status === 'accepted';
              const isDismissed = edit.status === 'dismissed';
              const exactFound =
                edit.originalQuote.trim().length > 0 &&
                chapter.content.includes(edit.originalQuote);

              return (
                <article
                  key={edit.id}
                  className={`bg-white border border-[#E4E4E7] rounded-xl p-5 md:p-6 transition-opacity ${
                    isDismissed ? 'opacity-50' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2 text-xs text-[#52525B]">
                      <span className="font-semibold text-[#18181B]">{edit.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{edit.severity.replace('-', ' ')}</span>
                      {isAccepted && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#1D4ED8] font-medium">Applied to draft</span>
                        </>
                      )}
                      {isDismissed && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#71717A]">Dismissed</span>
                        </>
                      )}
                    </div>

                    {!isAccepted && !isDismissed && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onDismissEdit(edit.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#71717A] hover:text-[#18181B] hover:bg-[#F4F4F5] rounded-md transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                          Dismiss
                        </button>
                        <button
                          type="button"
                          onClick={() => onAcceptEdit(edit)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors"
                        >
                          <Check className="w-3.5 h-3.5" />
                          {exactFound ? 'Accept Edit' : 'Mark Applied'}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-3">
                    <div className="bg-[#FEF2F2]/60 rounded-lg p-3.5">
                      <p className="text-[11px] font-medium text-[#991B1B] mb-1">Original</p>
                      <p className="font-serif text-[15px] leading-relaxed text-[#7F1D1D] line-through decoration-[#DC2626]/60">
                        {edit.originalQuote}
                      </p>
                    </div>
                    <div className="bg-[#EFF6FF]/80 rounded-lg p-3.5">
                      <p className="text-[11px] font-medium text-[#1E40AF] mb-1">Suggested Edit</p>
                      <p className="font-serif text-[15px] leading-relaxed text-[#1E3A8A]">
                        {edit.suggestedRevision}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm text-[#52525B] leading-relaxed mt-3">
                    <span className="font-medium text-[#18181B]">Editor note: </span>
                    {edit.editorNote}
                  </p>
                </article>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}

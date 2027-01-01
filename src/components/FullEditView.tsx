import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, Download, Loader2, RefreshCw } from 'lucide-react';
import type { Chapter, DepthFocus, DepthIntensity, RewriteMode } from '../types';
import {
  buildSingleChapterMarkdown,
  buildSingleChapterText,
  computeChapterTargetWords,
  computeWordDiff,
  countWords,
  DEPTH_FOCUSES,
  DEPTH_INTENSITIES,
  downloadTextFile,
  estimateBookPages,
  slugifyFilename,
} from '../utils/textUtils';

interface FullEditViewProps {
  chapter: Chapter;
  bookTitle: string;
  author: string;
  targetChapters: number;
  targetPages: number;
  onUpdateBookTarget: (targetChapters: number, targetPages: number) => void;
  initialMode?: RewriteMode;
  isRewriting: boolean;
  onGenerateRewrite: (options: {
    customDirection: string;
    mode: RewriteMode;
    intensity: DepthIntensity;
    focusAreas: DepthFocus[];
    targetChapterWords: number;
  }) => void;
  onApplyRewrite: (revisedText: string) => void;
  onSaveAndNextChapter: (revisedText: string) => void;
}

type DiffMode = 'clean' | 'side-by-side' | 'tracked';

const PAGE_PRESETS = [120, 150, 180, 220];

export default function FullEditView({
  chapter,
  bookTitle,
  author,
  targetChapters,
  targetPages,
  onUpdateBookTarget,
  initialMode = 'elaborate',
  isRewriting,
  onGenerateRewrite,
  onApplyRewrite,
  onSaveAndNextChapter,
}: FullEditViewProps) {
  const [rewriteMode, setRewriteMode] = useState<RewriteMode>(initialMode);
  const [useBookLengthTarget, setUseBookLengthTarget] = useState(true);
  const [intensity, setIntensity] = useState<DepthIntensity>('rich');
  const [focusAreas, setFocusAreas] = useState<DepthFocus[]>([
    'sensory',
    'interiority',
    'subtext',
    'stakes',
  ]);
  const [direction, setDirection] = useState('');
  const [viewMode, setViewMode] = useState<DiffMode>('clean');
  const [copied, setCopied] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setRewriteMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    }
    if (showExportMenu) {
      document.addEventListener('mousedown', handleOutside);
      return () => document.removeEventListener('mousedown', handleOutside);
    }
  }, [showExportMenu]);

  const rewrite = chapter.rewrite;
  const originalChapterWords = useMemo(() => countWords(chapter.content), [chapter.content]);
  const originalChapterPages = estimateBookPages(originalChapterWords);
  const targetChapterWords = useMemo(
    () => computeChapterTargetWords(targetPages, targetChapters),
    [targetPages, targetChapters]
  );
  const targetChapterPages = estimateBookPages(targetChapterWords);
  const chapterProgressPct = Math.min(
    100,
    targetChapterWords > 0 ? Math.round((originalChapterWords / targetChapterWords) * 100) : 0
  );

  const diffTokens = useMemo(() => {
    if (!rewrite) return [];
    return computeWordDiff(chapter.content, rewrite.revisedText);
  }, [chapter.content, rewrite]);

  const galleyParagraphs = useMemo(() => {
    if (!rewrite) return [];
    return rewrite.revisedText
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
  }, [rewrite]);

  function toggleFocus(id: DepthFocus) {
    setFocusAreas((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : [...prev, id]
    );
  }

  function handleCopy() {
    if (!rewrite) return;
    navigator.clipboard.writeText(rewrite.revisedText).catch(() => {});
    setCopied(true);
    setShowExportMenu(false);
    setTimeout(() => setCopied(false), 1600);
  }

  function handleExportChapterMd() {
    if (!rewrite) return;
    const slug = slugifyFilename(chapter.title || 'chapter');
    downloadTextFile(
      `${slug}.md`,
      buildSingleChapterMarkdown(bookTitle, chapter.title, rewrite.revisedText),
      'text/markdown;charset=utf-8'
    );
    setShowExportMenu(false);
  }

  function handleExportChapterTxt() {
    if (!rewrite) return;
    const slug = slugifyFilename(chapter.title || 'chapter');
    downloadTextFile(
      `${slug}.txt`,
      buildSingleChapterText(chapter.title, rewrite.revisedText)
    );
    setShowExportMenu(false);
  }

  function handleRun() {
    onGenerateRewrite({
      customDirection: direction,
      mode: rewriteMode,
      intensity,
      focusAreas,
      targetChapterWords: rewriteMode === 'elaborate' && useBookLengthTarget ? targetChapterWords : 0,
    });
  }

  const wordDelta = rewrite ? rewrite.revisedWordCount - rewrite.originalWordCount : 0;
  const wordDeltaPct =
    rewrite && rewrite.originalWordCount > 0
      ? Math.round((wordDelta / rewrite.originalWordCount) * 100)
      : 0;
  const revisedPages = rewrite ? estimateBookPages(rewrite.revisedWordCount) : 0;

  return (
    <div className="max-w-[1120px] mx-auto px-6 md:px-10 py-8 space-y-6">
      {/* Control card */}
      <div className="bg-white border border-[#E4E4E7] rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#18181B]">
              {rewriteMode === 'elaborate'
                ? 'Elaborate & Deepen Chapter'
                : 'Full Chapter Line Edit'}
            </h2>
            <p className="text-sm text-[#52525B] mt-1 max-w-[62ch]">
              {rewriteMode === 'elaborate'
                ? 'Expands each chapter to hit your full-book page goal while keeping every plot event, character, and outcome identical—so your finished book reads like a substantial hardcover release.'
                : 'Tightens pacing, trims filler, and sharpens sentence rhythm into a crisp, page-turning draft while preserving your voice.'}
            </p>
          </div>

          <button
            type="button"
            disabled={isRewriting}
            onClick={handleRun}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {isRewriting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {rewriteMode === 'elaborate' ? 'Deepening Chapter...' : 'Editing Chapter...'}
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" />
                {rewriteMode === 'elaborate'
                  ? rewrite
                    ? 'Re-Elaborate Chapter'
                    : 'Elaborate Chapter'
                  : rewrite
                    ? 'Regenerate Line Edit'
                    : 'Generate Line Edit'}
              </>
            )}
          </button>
        </div>

        {/* Mode switch */}
        <div className="flex flex-wrap items-center gap-4 pt-1">
          <div className="inline-flex items-center gap-1 p-1 bg-[#E4E4E7]/60 rounded-lg">
            <button
              type="button"
              onClick={() => setRewriteMode('elaborate')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                rewriteMode === 'elaborate'
                  ? 'bg-white text-[#18181B]'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              Elaborate &amp; Add Depth
            </button>
            <button
              type="button"
              onClick={() => setRewriteMode('polish')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                rewriteMode === 'polish'
                  ? 'bg-white text-[#18181B]'
                  : 'text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              Line Edit &amp; Tighten
            </button>
          </div>
          <span className="text-xs text-[#71717A]">
            Story Lock: plot points &amp; characters stay untouched
          </span>
        </div>

        {/* Elaboration controls */}
        {rewriteMode === 'elaborate' && (
          <div className="space-y-5 pt-4 border-t border-[#F4F4F5]">
            {/* Full-Book Length Planner */}
            <div className="bg-[#F8F9FA] border border-[#E4E4E7] rounded-lg p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#18181B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useBookLengthTarget}
                    onChange={(e) => setUseBookLengthTarget(e.target.checked)}
                    className="accent-[#1D4ED8]"
                  />
                  Expand every chapter to hit full-book page target
                </label>

                <span className="font-mono text-xs text-[#1D4ED8] tabular-nums">
                  Goal: ~{targetChapterWords.toLocaleString()} words / ch (~{targetChapterPages}{' '}
                  pages)
                </span>
              </div>

              {useBookLengthTarget && (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-medium text-[#52525B] mb-1">
                      Total Chapters in Book
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={targetChapters}
                      onChange={(e) =>
                        onUpdateBookTarget(
                          Math.max(1, Math.min(120, Number(e.target.value) || 1)),
                          targetPages
                        )
                      }
                      className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-[#E4E4E7] rounded-md focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-medium text-[#52525B] mb-1">
                      Target Printed Pages
                    </label>
                    <input
                      type="number"
                      min={40}
                      max={800}
                      step={10}
                      value={targetPages}
                      onChange={(e) =>
                        onUpdateBookTarget(
                          targetChapters,
                          Math.max(40, Math.min(800, Number(e.target.value) || 100))
                        )
                      }
                      className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-[#E4E4E7] rounded-md focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>

                  <div className="md:col-span-6">
                    <p className="text-[11px] font-medium text-[#52525B] mb-1">Quick Page Presets</p>
                    <div className="flex flex-wrap gap-1.5">
                      {PAGE_PRESETS.map((pages) => {
                        const active = targetPages === pages;
                        return (
                          <button
                            key={pages}
                            type="button"
                            onClick={() => onUpdateBookTarget(targetChapters, pages)}
                            className={`px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                              active
                                ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1E3A8A] font-medium'
                                : 'bg-white border-[#E4E4E7] text-[#52525B] hover:text-[#18181B]'
                            }`}
                          >
                            {pages}p
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {useBookLengthTarget && (
                <div className="pt-1">
                  <div className="flex items-center justify-between text-[11px] text-[#52525B] font-mono tabular-nums mb-1">
                    <span>
                      Current chapter: {originalChapterWords.toLocaleString()} words (~
                      {originalChapterPages} pages)
                    </span>
                    <span>
                      {chapterProgressPct}% of {targetChapterWords.toLocaleString()}-word chapter target
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#E4E4E7] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1D4ED8] rounded-full transition-all duration-300"
                      style={{ width: `${chapterProgressPct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {!useBookLengthTarget && (
                <div className="lg:col-span-7">
                  <p className="text-xs font-semibold text-[#52525B] mb-2">Relative Expansion</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {DEPTH_INTENSITIES.map((opt) => {
                      const active = intensity === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setIntensity(opt.id)}
                          className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors ${
                            active
                              ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1E3A8A]'
                              : 'bg-[#FAFAFA] border-[#E4E4E7] text-[#3F3F46] hover:bg-[#F4F4F5]'
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xs font-semibold">{opt.label}</span>
                            <span className="font-mono text-[11px] tabular-nums opacity-80">
                              {opt.target}
                            </span>
                          </div>
                          <p className="text-[11px] leading-snug mt-1 opacity-80">
                            {opt.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className={useBookLengthTarget ? 'lg:col-span-12' : 'lg:col-span-5'}>
                <p className="text-xs font-semibold text-[#52525B] mb-2">Depth Focus</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {DEPTH_FOCUSES.map((focus) => {
                    const active = focusAreas.includes(focus.id);
                    return (
                      <button
                        key={focus.id}
                        type="button"
                        onClick={() => toggleFocus(focus.id)}
                        className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors text-left flex items-center justify-between gap-1.5 ${
                          active
                            ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1E3A8A]'
                            : 'bg-[#FAFAFA] border-[#E4E4E7] text-[#52525B] hover:text-[#18181B]'
                        }`}
                      >
                        <span className="truncate">{focus.label}</span>
                        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        <input
          type="text"
          value={direction}
          onChange={(e) => setDirection(e.target.value)}
          placeholder={
            rewriteMode === 'elaborate'
              ? "Optional note (e.g., 'Let the opening scene breathe longer and deepen the emotional tension—keep every event identical')"
              : "Optional direction (e.g., 'Make the opening punchier, cut 15% of exposition, keep dialogue dry and witty')"
          }
          className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAFA] border border-[#E4E4E7] rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
        />
      </div>

      {/* Loading state */}
      {isRewriting && !rewrite && (
        <div className="bg-white border border-[#E4E4E7] rounded-xl py-20 px-6 text-center">
          <Loader2 className="w-6 h-6 text-[#1D4ED8] animate-spin mx-auto mb-4" />
          <p className="font-serif text-xl text-[#18181B] mb-1">
            {rewriteMode === 'elaborate'
              ? `Expanding ${chapter.title} to ~${targetChapterPages} printed pages`
              : `Line-editing ${chapter.title}`}
          </p>
          <p className="text-sm text-[#52525B]">
            Holding every plot beat steady while crafting full-length, publication-ready prose.
          </p>
        </div>
      )}

      {/* Output pane */}
      {rewrite && (
        <>
          <div className="bg-white border border-[#E4E4E7] rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#18181B]">
                  {rewrite.mode === 'elaborate'
                    ? 'Depth & Publication Notes'
                    : 'What Changed'}
                </h3>
                <p className="text-xs text-[#71717A] font-mono tabular-nums mt-0.5">
                  {rewrite.originalWordCount.toLocaleString()} words ({estimateBookPages(rewrite.originalWordCount)}p) →{' '}
                  {rewrite.revisedWordCount.toLocaleString()} words (~{revisedPages}p) ·{' '}
                  {wordDelta >= 0 ? '+' : ''}
                  {wordDelta} ({wordDeltaPct >= 0 ? '+' : ''}
                  {wordDeltaPct}%)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 bg-[#E4E4E7]/60 rounded-lg">
                  {([
                    ['clean', 'Published Galley'],
                    ['side-by-side', 'Side by Side'],
                    ['tracked', 'Tracked Changes'],
                  ] as Array<[DiffMode, string]>).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setViewMode(k)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        viewMode === k
                          ? 'bg-white text-[#18181B]'
                          : 'text-[#52525B] hover:text-[#18181B]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="relative" ref={exportMenuRef}>
                  <button
                    type="button"
                    onClick={() => setShowExportMenu((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#52525B] border border-[#E4E4E7] hover:text-[#18181B] rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export Chapter
                  </button>
                  {showExportMenu && (
                    <div className="absolute right-0 top-full mt-1.5 w-48 bg-white border border-[#E4E4E7] rounded-lg py-1 shadow-sm z-20">
                      <button
                        type="button"
                        onClick={handleExportChapterMd}
                        className="w-full text-left px-3 py-2 text-xs text-[#18181B] hover:bg-[#F4F4F5]"
                      >
                        Download Markdown (.md)
                      </button>
                      <button
                        type="button"
                        onClick={handleExportChapterTxt}
                        className="w-full text-left px-3 py-2 text-xs text-[#18181B] hover:bg-[#F4F4F5]"
                      >
                        Download Plain Text (.txt)
                      </button>
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="w-full flex items-center gap-1.5 text-left px-3 py-2 text-xs text-[#18181B] hover:bg-[#F4F4F5]"
                      >
                        <Copy className="w-3.5 h-3.5 text-[#71717A]" />
                        {copied ? 'Copied!' : 'Copy Chapter Text'}
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onApplyRewrite(rewrite.revisedText)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#18181B] bg-white border border-[#E4E4E7] hover:bg-[#F4F4F5] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                  Save Chapter
                </button>

                <button
                  type="button"
                  onClick={() => onSaveAndNextChapter(rewrite.revisedText)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Save &amp; Next Chapter
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <p className="text-sm text-[#3F3F46] leading-relaxed">{rewrite.editorialSummary}</p>

            {rewrite.keyShifts.length > 0 && (
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 pt-2 text-sm text-[#52525B]">
                {rewrite.keyShifts.map((shift, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-xs text-[#1D4ED8] mt-0.5 tabular-nums shrink-0">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span>{shift}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Authentic Hardcover Book Galley */}
          {viewMode === 'clean' && (
            <article className="bg-white border border-[#E4E4E7] rounded-xl px-8 sm:px-14 md:px-20 py-14 md:py-20">
              <div className="max-w-[60ch] mx-auto">
                {/* Running book header */}
                <div className="flex items-center justify-between text-[11px] tracking-[0.14em] text-[#A1A1AA] font-serif pb-10 mb-12 border-b border-[#F4F4F5]">
                  <span className="truncate">{author || 'Draft Proof'}</span>
                  <span className="truncate ml-4">{bookTitle || 'Untitled Manuscript'}</span>
                </div>

                {/* Centered chapter opener */}
                <header className="text-center mb-12">
                  <div className="w-8 h-px bg-[#D4D4D8] mx-auto mb-5" />
                  <h3 className="font-serif text-2xl md:text-[28px] font-semibold tracking-tight text-[#18181B]">
                    {chapter.title}
                  </h3>
                </header>

                {/* Hardcover serif typography with classic drop cap on paragraph 1 */}
                <div className="font-serif text-[17.5px] leading-[1.82] text-[#18181B]">
                  {galleyParagraphs.map((para, idx) => {
                    const isDialogue = para.startsWith('"') || para.startsWith('“');
                    if (idx === 0 && !isDialogue && para.length > 1) {
                      const firstChar = para.charAt(0);
                      const rest = para.slice(1);
                      return (
                        <p key={idx} className="mb-4 text-left sm:text-justify">
                          <span className="float-left font-serif text-[3.4rem] leading-[0.82] font-semibold text-[#18181B] pr-2.5 pt-1">
                            {firstChar}
                          </span>
                          {rest}
                        </p>
                      );
                    }
                    return (
                      <p
                        key={idx}
                        className={`text-left sm:text-justify ${
                          idx > 0 ? 'indent-7 mt-0.5' : ''
                        }`}
                      >
                        {para}
                      </p>
                    );
                  })}
                </div>

                {/* Chapter end ornament + printed page note */}
                <div className="mt-14 pt-6 flex flex-col items-center gap-3 text-[#A1A1AA]">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-px bg-[#E4E4E7]" />
                    <span className="font-serif text-xs" aria-hidden="true">
                      ✦
                    </span>
                    <span className="w-6 h-px bg-[#E4E4E7]" />
                  </div>
                  <p className="font-mono text-[11px] tabular-nums">
                    {rewrite.revisedWordCount.toLocaleString()} words · approx. {revisedPages} printed pages
                  </p>
                </div>
              </div>
            </article>
          )}

          {/* Side-by-side comparison */}
          {viewMode === 'side-by-side' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-[#E4E4E7] rounded-xl p-6 md:p-8">
                <p className="text-xs font-semibold text-[#71717A] mb-4 pb-3 border-b border-[#F4F4F5]">
                  Original Draft ({originalChapterWords.toLocaleString()} words · ~{originalChapterPages}p)
                </p>
                <div className="font-serif text-[16px] leading-[1.8] text-[#3F3F46] whitespace-pre-wrap">
                  {chapter.content}
                </div>
              </div>
              <div className="bg-white border border-[#E4E4E7] rounded-xl p-6 md:p-8">
                <p className="text-xs font-semibold text-[#1D4ED8] mb-4 pb-3 border-b border-[#F4F4F5]">
                  {rewrite.mode === 'elaborate' ? 'Published Expansion' : 'Edited Galley'} ({rewrite.revisedWordCount.toLocaleString()} words · ~{revisedPages}p)
                </p>
                <div className="font-serif text-[16px] leading-[1.8] text-[#18181B] whitespace-pre-wrap">
                  {rewrite.revisedText}
                </div>
              </div>
            </div>
          )}

          {/* Tracked changes diff */}
          {viewMode === 'tracked' && (
            <div className="bg-white border border-[#E4E4E7] rounded-xl p-7 md:p-10">
              <div className="flex items-center gap-5 text-xs text-[#71717A] mb-6 pb-4 border-b border-[#F4F4F5]">
                <span className="line-through text-[#991B1B] decoration-[#DC2626]/70">
                  Original / Replaced
                </span>
                <span className="text-[#1D4ED8] font-medium underline decoration-[#93C5FD] underline-offset-4">
                  Added / Deepened
                </span>
              </div>
              <div className="font-serif text-[17px] leading-[1.85] text-[#18181B] whitespace-pre-wrap max-w-[68ch] mx-auto">
                {diffTokens.map((tok, i) => {
                  if (tok.type === 'remove') {
                    return (
                      <span
                        key={i}
                        className="bg-[#FEE2E2] text-[#991B1B] line-through decoration-[#DC2626]/70 rounded-xs"
                      >
                        {tok.value}
                      </span>
                    );
                  }
                  if (tok.type === 'add') {
                    return (
                      <span
                        key={i}
                        className="bg-[#DBEAFE] text-[#1E3A8A] rounded-xs"
                      >
                        {tok.value}
                      </span>
                    );
                  }
                  return <span key={i}>{tok.value}</span>;
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

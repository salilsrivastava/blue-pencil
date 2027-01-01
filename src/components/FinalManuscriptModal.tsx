import { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  FileDown,
  Printer,
  Upload,
  X,
} from 'lucide-react';
import type { BookProject, Chapter } from '../types';
import {
  buildFullBookText,
  buildMarkdownExport,
  countWords,
  downloadTextFile,
  estimateBookPages,
  slugifyFilename,
} from '../utils/textUtils';

interface FinalManuscriptModalProps {
  project: BookProject;
  onClose: () => void;
  onSelectChapter: (chapterId: string) => void;
  onMoveChapter: (index: number, direction: -1 | 1) => void;
  onToggleFinalized: (chapterId: string) => void;
  onPrintBook: (includedIds: string[]) => void;
  onRestoreBackup: (nextProject: BookProject) => void;
}

export default function FinalManuscriptModal({
  project,
  onClose,
  onSelectChapter,
  onMoveChapter,
  onToggleFinalized,
  onPrintBook,
  onRestoreBackup,
}: FinalManuscriptModalProps) {
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const includedChapters: Chapter[] = useMemo(
    () => project.chapters.filter((ch) => !excludedIds.includes(ch.id)),
    [project.chapters, excludedIds]
  );

  const totalIncludedWords = useMemo(
    () => includedChapters.reduce((sum, ch) => sum + countWords(ch.content), 0),
    [includedChapters]
  );
  const totalPages = estimateBookPages(totalIncludedWords);
  const finalizedCount = project.chapters.filter((c) => c.finalized).length;
  const pageProgressPct = Math.min(
    100,
    project.targetPages > 0 ? Math.round((totalPages / project.targetPages) * 100) : 0
  );

  function toggleInclude(id: string) {
    setExcludedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleExportMarkdown() {
    if (includedChapters.length === 0) return;
    const slug = slugifyFilename(project.title || 'final-manuscript');
    downloadTextFile(
      `${slug}-final.md`,
      buildMarkdownExport(project.title, project.author, includedChapters),
      'text/markdown;charset=utf-8'
    );
  }

  function handleExportTxt() {
    if (includedChapters.length === 0) return;
    const slug = slugifyFilename(project.title || 'final-manuscript');
    downloadTextFile(
      `${slug}-final.txt`,
      buildFullBookText(project.title, project.author, includedChapters)
    );
  }

  function handleDownloadBackup() {
    const slug = slugifyFilename(project.title || 'book-project');
    downloadTextFile(
      `${slug}-backup.json`,
      JSON.stringify(project, null, 2),
      'application/json;charset=utf-8'
    );
  }

  function handleRestoreFile(file: File | undefined) {
    if (!file) return;
    setRestoreError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '')) as BookProject;
        if (!Array.isArray(parsed.chapters)) {
          throw new Error('This file is not a valid Blue Pencil backup.');
        }
        onRestoreBackup(parsed);
        onClose();
      } catch {
        setRestoreError('Could not read that backup file. Please choose a valid .json backup.');
      }
    };
    reader.readAsText(file);
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="final-manuscript-title"
    >
      <div className="bg-white border border-[#E4E4E7] rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#E4E4E7]">
          <div>
            <h2
              id="final-manuscript-title"
              className="font-serif text-2xl font-semibold text-[#18181B]"
            >
              Final Manuscript
            </h2>
            <p className="text-xs text-[#71717A] mt-0.5">
              Keep every edited chapter saved here, order your book, and compile your full edition
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close final manuscript dialog"
            className="p-2 text-[#71717A] hover:text-[#18181B] rounded-lg hover:bg-[#F4F4F5] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary metrics + progress */}
        <div className="px-6 py-4 bg-[#F8F9FA] border-b border-[#E4E4E7] space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#52525B] font-mono tabular-nums">
              <span className="font-semibold text-[#18181B]">
                {finalizedCount}/{project.chapters.length} finalized
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {project.chapters.length}/{project.targetChapters} chapters added
              </span>
              <span aria-hidden="true">·</span>
              <span>{totalIncludedWords.toLocaleString()} words</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#1D4ED8] font-medium">
                ~{totalPages} / {project.targetPages} printed pages
              </span>
            </div>
          </div>

          <div className="h-1.5 w-full bg-[#E4E4E7] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1D4ED8] rounded-full transition-all duration-300"
              style={{ width: `${pageProgressPct}%` }}
            />
          </div>
        </div>

        {/* Table of Contents */}
        <div className="flex-1 overflow-y-auto editorial-scroll divide-y divide-[#F4F4F5]">
          {project.chapters.map((ch, idx) => {
            const wc = countWords(ch.content);
            const pages = estimateBookPages(wc);
            const included = !excludedIds.includes(ch.id);

            return (
              <div
                key={ch.id}
                className={`px-6 py-3 flex items-center justify-between gap-4 hover:bg-[#FAFAFA] transition-colors ${
                  included ? '' : 'opacity-50'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <input
                    type="checkbox"
                    checked={included}
                    onChange={() => toggleInclude(ch.id)}
                    aria-label={`Include ${ch.title} in final manuscript`}
                    className="accent-[#1D4ED8] shrink-0"
                  />
                  <span className="font-mono text-xs text-[#A1A1AA] tabular-nums w-6 shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectChapter(ch.id);
                      onClose();
                    }}
                    className="text-left min-w-0 flex-1"
                  >
                    <p className="text-sm font-medium text-[#18181B] truncate hover:text-[#1D4ED8] transition-colors">
                      {ch.title || 'Untitled Chapter'}
                    </p>
                    <p className="font-mono text-[11px] text-[#71717A] tabular-nums mt-0.5">
                      {wc.toLocaleString()} words · ~{pages}p
                      {ch.finalized ? ' · Final' : ch.rewrite ? ' · Draft expanded' : ' · Draft'}
                    </p>
                  </button>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleFinalized(ch.id)}
                    title={ch.finalized ? 'Mark as draft' : 'Mark chapter as finalized'}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      ch.finalized
                        ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1E3A8A]'
                        : 'bg-white border-[#E4E4E7] text-[#52525B] hover:text-[#18181B]'
                    }`}
                  >
                    <Check className="w-3 h-3" />
                    {ch.finalized ? 'Final' : 'Mark Final'}
                  </button>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onMoveChapter(idx, -1)}
                    aria-label={`Move ${ch.title} up`}
                    className="p-1.5 text-[#71717A] hover:text-[#18181B] disabled:opacity-30 rounded hover:bg-[#F4F4F5]"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === project.chapters.length - 1}
                    onClick={() => onMoveChapter(idx, 1)}
                    aria-label={`Move ${ch.title} down`}
                    className="p-1.5 text-[#71717A] hover:text-[#18181B] disabled:opacity-30 rounded hover:bg-[#F4F4F5]"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-[#E4E4E7] bg-white space-y-3">
          {restoreError && (
            <p className="text-xs text-[#B91C1C]" role="alert">
              {restoreError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Project backup / restore */}
            <div className="flex items-center gap-2">
              <input
                ref={backupInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => handleRestoreFile(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#52525B] hover:text-[#18181B] hover:bg-[#F4F4F5] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <FileDown className="w-3.5 h-3.5" />
                Save Backup (.json)
              </button>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#52525B] hover:text-[#18181B] hover:bg-[#F4F4F5] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                Load Backup
              </button>
            </div>

            {/* Final book exports */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={includedChapters.length === 0}
                onClick={handleExportTxt}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#18181B] bg-white border border-[#E4E4E7] hover:bg-[#F4F4F5] disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                .txt
              </button>
              <button
                type="button"
                disabled={includedChapters.length === 0}
                onClick={handleExportMarkdown}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#18181B] bg-white border border-[#E4E4E7] hover:bg-[#F4F4F5] disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                .md
              </button>
              <button
                type="button"
                disabled={includedChapters.length === 0}
                onClick={() => {
                  onPrintBook(includedChapters.map((c) => c.id));
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" />
                Export Final Book PDF
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

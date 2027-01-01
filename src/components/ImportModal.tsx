import { useMemo, useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { countWords, splitIntoChapters } from '../utils/textUtils';

interface ImportModalProps {
  initialTitle: string;
  initialAuthor: string;
  initialGenre: string;
  initialAudience: string;
  onClose: () => void;
  onImport: (payload: {
    title: string;
    author: string;
    genre: string;
    targetAudience: string;
    chapters: Array<{ title: string; content: string }>;
    mode: 'replace' | 'append';
  }) => void;
  hasExistingChapters: boolean;
}

export default function ImportModal({
  initialTitle,
  initialAuthor,
  initialGenre,
  initialAudience,
  onClose,
  onImport,
  hasExistingChapters,
}: ImportModalProps) {
  const [title, setTitle] = useState(initialTitle);
  const [author, setAuthor] = useState(initialAuthor);
  const [genre, setGenre] = useState(initialGenre || 'Literary Thriller');
  const [targetAudience, setTargetAudience] = useState(
    initialAudience || 'Adult commercial readers'
  );
  const [rawText, setRawText] = useState('');
  const [autoSplit, setAutoSplit] = useState(true);
  const [mode, setMode] = useState<'replace' | 'append'>(
    hasExistingChapters ? 'append' : 'replace'
  );
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const previewChapters = useMemo(() => {
    if (!rawText.trim()) return [];
    if (!autoSplit) {
      return [{ title: 'Imported Chapter', content: rawText.trim() }];
    }
    return splitIntoChapters(rawText);
  }, [rawText, autoSplit]);

  const totalWords = useMemo(
    () => previewChapters.reduce((sum, ch) => sum + countWords(ch.content), 0),
    [previewChapters]
  );

  function handleFile(file: File | undefined) {
    if (!file) return;
    if (!/\.(txt|md|markdown|text)$/i.test(file.name)) {
      setError('Please upload a .txt or .md manuscript file (or paste text below).');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      setRawText(content);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.(txt|md|markdown|text)$/i, '').replace(/[-_]+/g, ' '));
      }
    };
    reader.readAsText(file);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rawText.trim() || previewChapters.length === 0) {
      setError('Paste your manuscript text or upload a .txt / .md file first.');
      return;
    }
    onImport({
      title: title.trim() || 'Untitled Manuscript',
      author: author.trim(),
      genre: genre.trim() || 'General Fiction',
      targetAudience: targetAudience.trim() || 'Adult commercial readers',
      chapters: previewChapters,
      mode,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="bg-white border border-[#E4E4E7] rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E4E7]">
          <div>
            <h2 id="import-modal-title" className="font-serif text-xl font-semibold text-[#18181B]">
              Import Manuscript
            </h2>
            <p className="text-xs text-[#71717A] mt-0.5">
              Upload a .txt or .md file, or paste one or more chapters directly
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import dialog"
            className="p-2 text-[#71717A] hover:text-[#18181B] rounded-lg hover:bg-[#F4F4F5] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto editorial-scroll p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#52525B] mb-1.5">
                Book Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., The Salt Ledger"
                className="w-full px-3 py-2 text-sm bg-white border border-[#E4E4E7] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52525B] mb-1.5">
                Author Name
              </label>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Your name"
                className="w-full px-3 py-2 text-sm bg-white border border-[#E4E4E7] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52525B] mb-1.5">
                Genre
              </label>
              <input
                type="text"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                placeholder="e.g., Sci-Fi, Memoir, Romance, Thriller"
                className="w-full px-3 py-2 text-sm bg-white border border-[#E4E4E7] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52525B] mb-1.5">
                Target Readers
              </label>
              <input
                type="text"
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                placeholder="e.g., Fans of Gillian Flynn"
                className="w-full px-3 py-2 text-sm bg-white border border-[#E4E4E7] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`border border-dashed rounded-lg px-4 py-5 text-center transition-colors ${
              isDragging
                ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                : 'border-[#D4D4D8] bg-[#FAFAFA]'
            }`}
          >
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md,.markdown,.text"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <Upload className="w-5 h-5 text-[#71717A] mx-auto mb-2" />
            <p className="text-sm text-[#52525B]">
              Drop a <span className="font-mono text-xs">.txt</span> or{' '}
              <span className="font-mono text-xs">.md</span> file here, or{' '}
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="text-[#1D4ED8] font-medium hover:underline"
              >
                browse files
              </button>
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-[#52525B]">
                Manuscript Text
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-[#52525B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSplit}
                  onChange={(e) => setAutoSplit(e.target.checked)}
                  className="accent-[#1D4ED8]"
                />
                Auto-split chapters on headings
              </label>
            </div>
            <textarea
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                if (error) setError('');
              }}
              rows={8}
              placeholder="Paste your chapter or entire manuscript here. Headings like 'Chapter 1', 'CHAPTER II', or '# Prologue' will automatically split into separate chapters."
              className="w-full p-3.5 text-sm font-serif leading-relaxed bg-white border border-[#E4E4E7] rounded-lg focus:outline-none focus:border-[#1D4ED8] resize-y"
            />
          </div>

          {previewChapters.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-[#52525B]">
              <span className="font-mono tabular-nums">
                Detected {previewChapters.length}{' '}
                {previewChapters.length === 1 ? 'chapter' : 'chapters'} ·{' '}
                {totalWords.toLocaleString()} words
              </span>
              {hasExistingChapters && (
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="importMode"
                      checked={mode === 'append'}
                      onChange={() => setMode('append')}
                      className="accent-[#1D4ED8]"
                    />
                    Add to project
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="importMode"
                      checked={mode === 'replace'}
                      onChange={() => setMode('replace')}
                      className="accent-[#1D4ED8]"
                    />
                    Replace manuscript
                  </label>
                </div>
              )}
            </div>
          )}

          {error && (
            <p className="text-sm text-[#B91C1C]" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E4E4E7]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#52525B] hover:text-[#18181B] rounded-lg hover:bg-[#F4F4F5] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors"
            >
              Import Manuscript
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Printer,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  BookPitchKit,
  BookProject,
  Chapter,
  ChapterAnalysis,
  DepthFocus,
  DepthIntensity,
  EditorChatMessage,
  EditorPersona,
  EditPassType,
  FullRewriteResult,
  LineEditSuggestion,
  RewriteMode,
  WorkspaceView,
} from './types';
import {
  avgSentenceLength,
  buildMarkdownExport,
  countWords,
  downloadTextFile,
  EDIT_PASSES,
  EDITOR_PERSONAS,
  estimateBookPages,
  estimateReadingTime,
  makeId,
  SAMPLE_CHAPTER,
} from './utils/textUtils';
import WelcomeHero from './components/WelcomeHero';
import ImportModal from './components/ImportModal';
import RedlinesView from './components/RedlinesView';
import FullEditView from './components/FullEditView';
import PitchKitView from './components/PitchKitView';
import FinalManuscriptModal from './components/FinalManuscriptModal';

const STORAGE_KEY = 'blue_pencil_project_v1';

const EMPTY_PROJECT: BookProject = {
  title: '',
  author: '',
  genre: 'Literary Thriller',
  targetAudience: 'Adult commercial readers',
  targetChapters: 18,
  targetPages: 130,
  persona: 'commercial-hit',
  passType: 'bestseller',
  chapters: [],
  activeChapterId: '',
  chatHistory: [],
  updatedAt: new Date().toISOString(),
};

function loadInitialProject(): BookProject {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_PROJECT;
    const parsed = JSON.parse(raw) as Partial<BookProject>;
    if (!Array.isArray(parsed.chapters)) return EMPTY_PROJECT;
    return {
      ...EMPTY_PROJECT,
      ...parsed,
      targetChapters:
        typeof parsed.targetChapters === 'number' && parsed.targetChapters > 0
          ? parsed.targetChapters
          : 18,
      targetPages:
        typeof parsed.targetPages === 'number' && parsed.targetPages >= 40
          ? parsed.targetPages
          : 130,
      chatHistory: Array.isArray(parsed.chatHistory) ? parsed.chatHistory : [],
    };
  } catch {
    return EMPTY_PROJECT;
  }
}

export default function App() {
  const [project, setProject] = useState<BookProject>(loadInitialProject);
  const [view, setView] = useState<WorkspaceView>('manuscript');
  const [fullEditMode, setFullEditMode] = useState<RewriteMode>('elaborate');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showAddBookPage, setShowAddBookPage] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showFinalModal, setShowFinalModal] = useState(false);
  const [printChapterIds, setPrintChapterIds] = useState<string[] | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRewriting, setIsRewriting] = useState(false);
  const [isGeneratingPitch, setIsGeneratingPitch] = useState(false);
  const [isConsulting, setIsConsulting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [project]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    }
    if (showExportMenu) {
      document.addEventListener('mousedown', handleOutsideClick);
      return () => document.removeEventListener('mousedown', handleOutsideClick);
    }
  }, [showExportMenu]);

  function showToast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2800);
  }

  const hasChapters = project.chapters.length > 0;
  const activeChapter: Chapter | undefined = useMemo(
    () =>
      project.chapters.find((c) => c.id === project.activeChapterId) ??
      project.chapters[0],
    [project.chapters, project.activeChapterId]
  );

  const totalBookWords = useMemo(
    () => project.chapters.reduce((sum, ch) => sum + countWords(ch.content), 0),
    [project.chapters]
  );

  const chapterStats = useMemo(() => {
    if (!activeChapter) return { words: 0, readTime: '1 min read', avgSent: 0 };
    const words = countWords(activeChapter.content);
    return {
      words,
      readTime: estimateReadingTime(words),
      avgSent: avgSentenceLength(activeChapter.content),
    };
  }, [activeChapter]);

  function updateActiveChapter(updater: (ch: Chapter) => Chapter) {
    if (!activeChapter) return;
    setProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      chapters: prev.chapters.map((c) => (c.id === activeChapter.id ? updater(c) : c)),
    }));
  }

  function handleStartBlank() {
    const newId = makeId('ch');
    const newChapter: Chapter = {
      id: newId,
      title: 'Chapter 1',
      content: '',
      notes: '',
    };
    setProject((prev) => ({
      ...prev,
      title: prev.title || 'Untitled Manuscript',
      chapters: [newChapter],
      activeChapterId: newId,
      updatedAt: new Date().toISOString(),
    }));
    setShowAddBookPage(false);
    setView('manuscript');
  }

  function handleLoadSample() {
    const newId = makeId('ch');
    const sample: Chapter = {
      id: newId,
      title: SAMPLE_CHAPTER.chapterTitle,
      content: SAMPLE_CHAPTER.content,
      notes: '',
    };
    setProject((prev) => ({
      ...prev,
      title: SAMPLE_CHAPTER.title,
      author: SAMPLE_CHAPTER.author,
      genre: SAMPLE_CHAPTER.genre,
      targetAudience: 'Adult thriller & literary mystery readers',
      chapters: [sample],
      activeChapterId: newId,
      updatedAt: new Date().toISOString(),
    }));
    setShowAddBookPage(false);
    setView('manuscript');
    showToast('Sample chapter loaded — click Analyze Chapter to see live redlines.');
  }

  function handleImport(payload: {
    title: string;
    author: string;
    genre: string;
    targetAudience: string;
    chapters: Array<{ title: string; content: string }>;
    mode: 'replace' | 'append';
  }) {
    const newChapters: Chapter[] = payload.chapters.map((ch) => ({
      id: makeId('ch'),
      title: ch.title,
      content: ch.content,
      notes: '',
    }));

    setProject((prev) => {
      const chapters =
        payload.mode === 'replace' ? newChapters : [...prev.chapters, ...newChapters];
      return {
        ...prev,
        title: payload.title,
        author: payload.author,
        genre: payload.genre,
        targetAudience: payload.targetAudience,
        chapters,
        activeChapterId: newChapters[0]?.id ?? prev.activeChapterId,
        updatedAt: new Date().toISOString(),
      };
    });
    setShowImport(false);
    setShowAddBookPage(false);
    setView('manuscript');
    showToast(
      `Imported ${newChapters.length} ${newChapters.length === 1 ? 'chapter' : 'chapters'}.`
    );
  }

  function handleAddChapter() {
    const nextNum = project.chapters.length + 1;
    const newId = makeId('ch');
    const ch: Chapter = {
      id: newId,
      title: `Chapter ${nextNum}`,
      content: '',
      notes: '',
    };
    setProject((prev) => ({
      ...prev,
      chapters: [...prev.chapters, ch],
      activeChapterId: newId,
      updatedAt: new Date().toISOString(),
    }));
    setView('manuscript');
  }

  function handleDeleteChapter(id: string) {
    setProject((prev) => {
      const remaining = prev.chapters.filter((c) => c.id !== id);
      const nextActive =
        prev.activeChapterId === id ? (remaining[0]?.id ?? '') : prev.activeChapterId;
      return {
        ...prev,
        chapters: remaining,
        activeChapterId: nextActive,
        updatedAt: new Date().toISOString(),
      };
    });
  }

  async function handleRunAnalysis() {
    if (!activeChapter) {
      setShowImport(true);
      return;
    }
    if (countWords(activeChapter.content) < 20) {
      setErrorMsg('Please write or paste at least 20 words in this chapter before analyzing.');
      setView('manuscript');
      return;
    }

    setErrorMsg(null);
    setIsAnalyzing(true);
    setView('redlines');

    try {
      const res = await fetch('/api/edit/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterTitle: activeChapter.title,
          chapterText: activeChapter.content,
          bookTitle: project.title,
          genre: project.genre,
          targetAudience: project.targetAudience,
          persona: project.persona,
          passType: project.passType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not complete editorial pass.');
      }

      const analysis = data as ChapterAnalysis;
      updateActiveChapter((ch) => ({ ...ch, analysis }));
      showToast(`Editorial pass complete — ${analysis.lineEdits.length} line notes ready.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to analyze chapter.');
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleAcceptEdit(edit: LineEditSuggestion) {
    updateActiveChapter((ch) => {
      const exactMatch =
        edit.originalQuote.trim().length > 0 && ch.content.includes(edit.originalQuote);
      const updatedContent = exactMatch
        ? ch.content.replace(edit.originalQuote, edit.suggestedRevision)
        : ch.content;
      const updatedAnalysis = ch.analysis
        ? {
            ...ch.analysis,
            lineEdits: ch.analysis.lineEdits.map((e) =>
              e.id === edit.id ? { ...e, status: 'accepted' as const } : e
            ),
          }
        : undefined;
      return {
        ...ch,
        content: updatedContent,
        analysis: updatedAnalysis,
      };
    });
    showToast('Edit applied to your manuscript.');
  }

  function handleDismissEdit(editId: string) {
    updateActiveChapter((ch) => ({
      ...ch,
      analysis: ch.analysis
        ? {
            ...ch.analysis,
            lineEdits: ch.analysis.lineEdits.map((e) =>
              e.id === editId ? { ...e, status: 'dismissed' as const } : e
            ),
          }
        : undefined,
    }));
  }

  function handleAcceptAllPending() {
    let applied = 0;
    updateActiveChapter((ch) => {
      if (!ch.analysis) return ch;
      let nextContent = ch.content;
      const nextEdits = ch.analysis.lineEdits.map((e) => {
        if (e.status === 'accepted' || e.status === 'dismissed') return e;
        if (e.originalQuote.trim().length > 0 && nextContent.includes(e.originalQuote)) {
          nextContent = nextContent.replace(e.originalQuote, e.suggestedRevision);
          applied++;
        }
        return { ...e, status: 'accepted' as const };
      });
      return {
        ...ch,
        content: nextContent,
        analysis: { ...ch.analysis, lineEdits: nextEdits },
      };
    });
    showToast(
      applied > 0
        ? `Applied ${applied} line edits directly to your chapter.`
        : 'All pending edits marked applied.'
    );
  }

  function handleApplyOpeningHook(revisedOpening: string) {
    updateActiveChapter((ch) => {
      const paras = ch.content.split(/\n\s*\n/);
      if (paras.length === 0) return { ...ch, content: revisedOpening };
      paras[0] = revisedOpening.trim();
      return { ...ch, content: paras.join('\n\n') };
    });
    showToast('First paragraph replaced with stronger hook.');
  }

  function handleApplyClosingBeat(revisedEnding: string) {
    updateActiveChapter((ch) => {
      const paras = ch.content.split(/\n\s*\n/);
      if (paras.length === 0) return { ...ch, content: revisedEnding };
      paras[paras.length - 1] = revisedEnding.trim();
      return { ...ch, content: paras.join('\n\n') };
    });
    showToast('Closing paragraph updated with sharper beat.');
  }

  async function handleGenerateRewrite(options: {
    customDirection: string;
    mode: RewriteMode;
    intensity: DepthIntensity;
    focusAreas: DepthFocus[];
    targetChapterWords: number;
  }) {
    if (!activeChapter) return;
    if (countWords(activeChapter.content) < 15) {
      setErrorMsg('Add at least 15 words before generating a full edit or expansion.');
      return;
    }

    setErrorMsg(null);
    setIsRewriting(true);
    try {
      const res = await fetch('/api/edit/rewrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterTitle: activeChapter.title,
          chapterText: activeChapter.content,
          bookTitle: project.title,
          genre: project.genre,
          targetAudience: project.targetAudience,
          persona: project.persona,
          passType: project.passType,
          customDirection: options.customDirection,
          mode: options.mode,
          intensity: options.intensity,
          focusAreas: options.focusAreas,
          targetChapters: project.targetChapters,
          targetPages: project.targetPages,
          targetChapterWords: options.targetChapterWords,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not complete chapter edit.');
      }
      updateActiveChapter((ch) => ({ ...ch, rewrite: data as FullRewriteResult }));
      const estPages = estimateBookPages(data.revisedWordCount ?? 0);
      showToast(
        options.mode === 'elaborate'
          ? `Chapter expanded to ${Number(data.revisedWordCount || 0).toLocaleString()} words (~${estPages} printed pages).`
          : 'Full chapter edit ready for review.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process chapter.');
    } finally {
      setIsRewriting(false);
    }
  }

  function handleApplyRewrite(revisedText: string) {
    updateActiveChapter((ch) => ({ ...ch, content: revisedText, finalized: true }));
    setView('manuscript');
    showToast('Chapter saved and marked final.');
  }

  function handleSaveAndNextChapter(revisedText: string) {
    if (!activeChapter) return;
    const currentIndex = project.chapters.findIndex((c) => c.id === activeChapter.id);
    const nextExisting =
      currentIndex >= 0 && currentIndex + 1 < project.chapters.length
        ? project.chapters[currentIndex + 1]
        : undefined;

    if (nextExisting) {
      setProject((prev) => ({
        ...prev,
        activeChapterId: nextExisting.id,
        updatedAt: new Date().toISOString(),
        chapters: prev.chapters.map((c) =>
          c.id === activeChapter.id ? { ...c, content: revisedText, finalized: true } : c
        ),
      }));
      setView('manuscript');
      showToast(`Saved "${activeChapter.title}" — opened "${nextExisting.title}".`);
      return;
    }

    const nextNum = project.chapters.length + 1;
    const newId = makeId('ch');
    const newChapter: Chapter = {
      id: newId,
      title: `Chapter ${nextNum}`,
      content: '',
      notes: '',
    };
    setProject((prev) => ({
      ...prev,
      activeChapterId: newId,
      updatedAt: new Date().toISOString(),
      chapters: [
        ...prev.chapters.map((c) =>
          c.id === activeChapter.id ? { ...c, content: revisedText, finalized: true } : c
        ),
        newChapter,
      ],
    }));
    setView('manuscript');
    showToast(`Saved "${activeChapter.title}" — paste Chapter ${nextNum} to continue.`);
  }

  function handleMoveChapter(index: number, direction: -1 | 1) {
    setProject((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.chapters.length) return prev;
      const next = [...prev.chapters];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return { ...prev, chapters: next, updatedAt: new Date().toISOString() };
    });
  }

  function handleToggleFinalized(chapterId: string) {
    setProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      chapters: prev.chapters.map((c) =>
        c.id === chapterId ? { ...c, finalized: !c.finalized } : c
      ),
    }));
  }

  function handleRestoreBackup(nextProject: BookProject) {
    setProject({
      ...EMPTY_PROJECT,
      ...nextProject,
      targetChapters:
        typeof nextProject.targetChapters === 'number' && nextProject.targetChapters > 0
          ? nextProject.targetChapters
          : 18,
      targetPages:
        typeof nextProject.targetPages === 'number' && nextProject.targetPages >= 40
          ? nextProject.targetPages
          : 130,
      chatHistory: Array.isArray(nextProject.chatHistory) ? nextProject.chatHistory : [],
      updatedAt: new Date().toISOString(),
    });
    setShowAddBookPage(false);
    setView('manuscript');
    showToast(`Restored "${nextProject.title || 'Manuscript'}" (${nextProject.chapters.length} chapters).`);
  }

  function handlePrintSelected(ids: string[]) {
    setPrintChapterIds(ids);
    setTimeout(() => {
      window.print();
      setTimeout(() => setPrintChapterIds(null), 500);
    }, 100);
  }

  async function handleGeneratePitch() {
    const sampleText = project.chapters
      .map((c) => `${c.title}\n${c.content}`)
      .join('\n\n')
      .trim();
    if (countWords(sampleText) < 25) {
      setErrorMsg('Add at least a short chapter excerpt before generating a pitch kit.');
      return;
    }

    setErrorMsg(null);
    setIsGeneratingPitch(true);
    try {
      const res = await fetch('/api/edit/blurb', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookTitle: project.title,
          author: project.author,
          genre: project.genre,
          targetAudience: project.targetAudience,
          persona: project.persona,
          sampleText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate pitch kit.');
      }
      setProject((prev) => ({ ...prev, pitchKit: data as BookPitchKit }));
      showToast('Commercial pitch kit drafted.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate pitch kit.');
    } finally {
      setIsGeneratingPitch(false);
    }
  }

  async function handleAskEditor(question: string) {
    const userMsg: EditorChatMessage = {
      id: makeId('msg'),
      role: 'user',
      text: question,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...project.chatHistory, userMsg];
    setProject((prev) => ({ ...prev, chatHistory: nextHistory }));
    setErrorMsg(null);
    setIsConsulting(true);

    try {
      const res = await fetch('/api/edit/consult', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          chapterTitle: activeChapter?.title || '',
          chapterText: activeChapter?.content || '',
          bookTitle: project.title,
          genre: project.genre,
          persona: project.persona,
          history: project.chatHistory,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not reach the editor.');
      }
      const editorMsg: EditorChatMessage = {
        id: makeId('msg'),
        role: 'editor',
        text: data.reply,
        timestamp: new Date().toISOString(),
      };
      setProject((prev) => ({
        ...prev,
        chatHistory: [...prev.chatHistory, editorMsg],
      }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to get editor reply.');
    } finally {
      setIsConsulting(false);
    }
  }

  function handleExportMarkdown() {
    const slug = (project.title || 'manuscript').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadTextFile(
      `${slug}.md`,
      buildMarkdownExport(project.title, project.author, project.chapters),
      'text/markdown;charset=utf-8'
    );
    setShowExportMenu(false);
  }

  function handleExportTxt() {
    const slug = (project.title || 'manuscript').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const body = project.chapters
      .map((c) => `${c.title}\n\n${c.content.trim()}`)
      .join('\n\n\n* * *\n\n\n');
    downloadTextFile(`${slug}.txt`, `${project.title || 'Untitled'}\n${project.author ? `by ${project.author}\n` : ''}\n\n${body}`);
    setShowExportMenu(false);
  }

  function handlePrintGalley() {
    setShowExportMenu(false);
    setTimeout(() => window.print(), 60);
  }

  const navItems: Array<{ id: WorkspaceView; label: string }> = [
    { id: 'manuscript', label: 'Manuscript' },
    { id: 'redlines', label: 'Redlines' },
    { id: 'full-edit', label: 'Full Edit' },
    { id: 'pitch', label: 'Book Pitch' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-[#18181B]">
      {/* Strict 3-zone Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-white border-b border-[#E4E4E7] px-5 md:px-7 flex items-center justify-between gap-8 no-print">
        {/* Zone 1: Single text wordmark — returns to Add Book page */}
        <button
          type="button"
          onClick={() => setShowAddBookPage(true)}
          title="Go to Add Book page"
          className="font-serif text-lg font-bold tracking-tight text-[#18181B] hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
        >
          Blue Pencil
        </button>

        {/* Zone 2: 4 clean single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          {navItems.map((item) => {
            const active = !showAddBookPage && view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={!hasChapters && item.id !== 'manuscript'}
                onClick={() => {
                  setShowAddBookPage(false);
                  setView(item.id);
                }}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  active
                    ? 'text-[#18181B] border-[#1D4ED8]'
                    : 'text-[#52525B] border-transparent hover:text-[#18181B] disabled:opacity-40 disabled:cursor-not-allowed'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <button
          type="button"
          disabled={isAnalyzing}
          onClick={() => {
            if (!hasChapters || showAddBookPage) {
              setShowImport(true);
            } else {
              handleRunAnalysis();
            }
          }}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {isAnalyzing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {!hasChapters || showAddBookPage
            ? 'Import Book'
            : isAnalyzing
              ? 'Analyzing...'
              : 'Analyze Chapter'}
        </button>
      </header>

      {/* Mobile secondary nav strip (only when chapters exist and not on Add Book page) */}
      {hasChapters && !showAddBookPage && (
        <nav className="md:hidden flex items-center justify-around bg-white border-b border-[#E4E4E7] px-2 h-11 no-print">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`px-2 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 ${
                view === item.id
                  ? 'text-[#18181B] border-[#1D4ED8]'
                  : 'text-[#71717A] border-transparent'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      )}

      {/* Error banner */}
      {errorMsg && (
        <div
          role="alert"
          className="bg-[#FEF2F2] border-b border-[#FECACA] px-6 py-2.5 flex items-center justify-between gap-4 text-sm text-[#991B1B] no-print"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Dismiss error"
            className="p-1 hover:bg-[#FEE2E2] rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col no-print">
        {!hasChapters || showAddBookPage ? (
          <WelcomeHero
            onImportClick={() => setShowImport(true)}
            onStartBlank={handleStartBlank}
            onLoadSample={handleLoadSample}
            onReturnToDraft={hasChapters ? () => setShowAddBookPage(false) : undefined}
            currentBookTitle={project.title}
          />
        ) : (
          <div className="flex-1 flex min-h-[calc(100vh-3.5rem)]">
            {/* Collapsible Chapter Rail */}
            {sidebarOpen && (
              <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-white border-r border-[#E4E4E7]">
                <div className="p-4 border-b border-[#E4E4E7]">
                  <input
                    type="text"
                    value={project.title}
                    onChange={(e) =>
                      setProject((prev) => ({ ...prev, title: e.target.value }))
                    }
                    placeholder="Untitled Manuscript"
                    aria-label="Book title"
                    className="w-full font-serif text-base font-semibold text-[#18181B] bg-transparent focus:outline-none focus:bg-[#F8F9FA] rounded px-1 -mx-1"
                  />
                  <input
                    type="text"
                    value={project.genre}
                    onChange={(e) =>
                      setProject((prev) => ({ ...prev, genre: e.target.value }))
                    }
                    placeholder="Genre"
                    aria-label="Book genre"
                    className="w-full text-xs text-[#71717A] bg-transparent focus:outline-none focus:bg-[#F8F9FA] rounded px-1 -mx-1 mt-0.5"
                  />
                  <p className="font-mono text-[11px] text-[#A1A1AA] tabular-nums mt-2">
                    {project.chapters.length}/{project.targetChapters} ch · ~
                    {estimateBookPages(totalBookWords)}/{project.targetPages}p
                  </p>
                </div>

                <div className="flex-1 overflow-y-auto editorial-scroll p-2.5 space-y-0.5">
                  {project.chapters.map((ch) => {
                    const isActive = ch.id === activeChapter?.id;
                    const wc = countWords(ch.content);
                    return (
                      <div
                        key={ch.id}
                        className={`group flex items-start justify-between gap-2 rounded-lg px-2.5 py-2 transition-colors ${
                          isActive
                            ? 'bg-[#EFF6FF] text-[#1E3A8A]'
                            : 'text-[#3F3F46] hover:bg-[#F4F4F5]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setProject((prev) => ({ ...prev, activeChapterId: ch.id }))
                          }
                          className="flex-1 min-w-0 text-left"
                        >
                          <p className="text-sm font-medium truncate">{ch.title || 'Untitled'}</p>
                          <p className="font-mono text-[11px] text-[#71717A] tabular-nums mt-0.5">
                            {wc.toLocaleString()} words · ~{estimateBookPages(wc)}p
                            {ch.finalized
                              ? ' · Final'
                              : ch.analysis
                                ? ` · ${ch.analysis.scores.overall}/100`
                                : ''}
                          </p>
                        </button>
                        {project.chapters.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteChapter(ch.id)}
                            aria-label={`Delete ${ch.title}`}
                            className="p-1 text-[#A1A1AA] hover:text-[#B91C1C] opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="p-3 border-t border-[#E4E4E7] space-y-1.5">
                  <button
                    type="button"
                    onClick={handleAddChapter}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#18181B] hover:bg-[#F4F4F5] rounded-lg transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New Chapter
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddBookPage(true)}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#52525B] hover:text-[#18181B] hover:bg-[#F4F4F5] rounded-lg transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Add / Submit Book
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowFinalModal(true)}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-lg transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Final Manuscript ({project.chapters.filter((c) => c.finalized).length}/
                    {project.chapters.length})
                  </button>

                  <div className="relative" ref={exportRef}>
                    <button
                      type="button"
                      onClick={() => setShowExportMenu((v) => !v)}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#52525B] hover:text-[#18181B] hover:bg-[#F4F4F5] rounded-lg transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export Manuscript
                    </button>
                    {showExportMenu && (
                      <div className="absolute bottom-full left-0 right-0 mb-1.5 bg-white border border-[#E4E4E7] rounded-lg py-1 shadow-sm z-20">
                        <button
                          type="button"
                          onClick={handleExportMarkdown}
                          className="w-full text-left px-3 py-2 text-xs text-[#18181B] hover:bg-[#F4F4F5]"
                        >
                          Download Markdown (.md)
                        </button>
                        <button
                          type="button"
                          onClick={handleExportTxt}
                          className="w-full text-left px-3 py-2 text-xs text-[#18181B] hover:bg-[#F4F4F5]"
                        >
                          Download Plain Text (.txt)
                        </button>
                        <button
                          type="button"
                          onClick={handlePrintGalley}
                          className="w-full flex items-center gap-1.5 text-left px-3 py-2 text-xs text-[#18181B] hover:bg-[#F4F4F5]"
                        >
                          <Printer className="w-3.5 h-3.5 text-[#71717A]" />
                          Print / Save Galley PDF
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </aside>
            )}

            {/* Active Workspace Area */}
            <div className="flex-1 min-w-0 flex flex-col">
              {/* Quiet Editor Settings Bar below Top Bar */}
              <div className="bg-[#F6F7F9] border-b border-[#E4E4E7] px-5 md:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSidebarOpen((v) => !v)}
                    aria-label={sidebarOpen ? 'Hide chapters sidebar' : 'Show chapters sidebar'}
                    className="hidden lg:inline-flex p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#E4E4E7]/60 rounded-md transition-colors"
                  >
                    {sidebarOpen ? (
                      <PanelLeftClose className="w-4 h-4" />
                    ) : (
                      <PanelLeftOpen className="w-4 h-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAddBookPage(true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#1D4ED8] bg-white border border-[#E4E4E7] hover:bg-[#EFF6FF] hover:border-[#BFDBFE] rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    <span aria-hidden="true">←</span>
                    Add Book
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowFinalModal(true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#18181B] bg-white border border-[#E4E4E7] hover:bg-[#F4F4F5] rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    Final Book ({project.chapters.filter((c) => c.finalized).length}/
                    {project.targetChapters})
                  </button>

                  <label className="flex items-center gap-1.5 text-xs text-[#52525B]">
                    <span>Editor:</span>
                    <select
                      value={project.persona}
                      onChange={(e) =>
                        setProject((prev) => ({
                          ...prev,
                          persona: e.target.value as EditorPersona,
                        }))
                      }
                      className="text-xs font-medium text-[#18181B] bg-white border border-[#E4E4E7] rounded-md px-2 py-1 focus:outline-none focus:border-[#1D4ED8]"
                    >
                      {EDITOR_PERSONAS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex items-center gap-1.5 text-xs text-[#52525B]">
                    <span>Pass:</span>
                    <select
                      value={project.passType}
                      onChange={(e) =>
                        setProject((prev) => ({
                          ...prev,
                          passType: e.target.value as EditPassType,
                        }))
                      }
                      className="text-xs font-medium text-[#18181B] bg-white border border-[#E4E4E7] rounded-md px-2 py-1 focus:outline-none focus:border-[#1D4ED8]"
                    >
                      {EDIT_PASSES.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="flex items-center gap-2 text-xs text-[#71717A] font-mono tabular-nums">
                  <span>{chapterStats.words.toLocaleString()} words</span>
                  <span aria-hidden="true">·</span>
                  <span>~{estimateBookPages(chapterStats.words)} pages</span>
                  <span aria-hidden="true">·</span>
                  <span>{chapterStats.readTime}</span>
                  {chapterStats.words > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>~{chapterStats.avgSent} words/sentence</span>
                    </>
                  )}
                </div>
              </div>

              {/* View Router */}
              {activeChapter && view === 'manuscript' && (
                <div className="flex-1 px-4 sm:px-6 md:px-10 py-8 md:py-10">
                  <div className="max-w-[78ch] mx-auto bg-white border border-[#E4E4E7] rounded-xl px-7 sm:px-12 py-10 md:py-14 min-h-[72vh] flex flex-col">
                    <div className="flex flex-wrap items-baseline justify-between gap-4 mb-8 pb-4 border-b border-[#F4F4F5]">
                      <input
                        type="text"
                        value={activeChapter.title}
                        onChange={(e) =>
                          updateActiveChapter((ch) => ({ ...ch, title: e.target.value }))
                        }
                        placeholder="Chapter Title"
                        className="flex-1 min-w-[200px] font-serif text-2xl md:text-3xl font-semibold text-[#18181B] bg-transparent focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setFullEditMode('elaborate');
                          setView('full-edit');
                        }}
                        className="text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] hover:underline whitespace-nowrap shrink-0"
                      >
                        Elaborate &amp; Deepen →
                      </button>
                    </div>
                    <textarea
                      value={activeChapter.content}
                      onChange={(e) =>
                        updateActiveChapter((ch) => ({ ...ch, content: e.target.value }))
                      }
                      placeholder="Begin writing or paste your chapter text here. When ready, click Analyze Chapter in the top right for candid feedback, or Elaborate & Deepen above to enrich it for publication."
                      className="flex-1 w-full min-h-[460px] font-serif text-[17.5px] leading-[1.85] text-[#18181B] placeholder:text-[#A1A1AA] bg-transparent resize-none focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {activeChapter && view === 'redlines' && (
                <RedlinesView
                  chapter={activeChapter}
                  isAnalyzing={isAnalyzing}
                  onRunAnalysis={handleRunAnalysis}
                  onAcceptEdit={handleAcceptEdit}
                  onDismissEdit={handleDismissEdit}
                  onAcceptAllPending={handleAcceptAllPending}
                  onApplyOpeningHook={handleApplyOpeningHook}
                  onApplyClosingBeat={handleApplyClosingBeat}
                />
              )}

              {activeChapter && view === 'full-edit' && (
                <FullEditView
                  chapter={activeChapter}
                  bookTitle={project.title}
                  author={project.author}
                  targetChapters={project.targetChapters}
                  targetPages={project.targetPages}
                  onUpdateBookTarget={(nextChapters, nextPages) =>
                    setProject((prev) => ({
                      ...prev,
                      targetChapters: nextChapters,
                      targetPages: nextPages,
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                  initialMode={fullEditMode}
                  isRewriting={isRewriting}
                  onGenerateRewrite={handleGenerateRewrite}
                  onApplyRewrite={handleApplyRewrite}
                  onSaveAndNextChapter={handleSaveAndNextChapter}
                />
              )}

              {view === 'pitch' && (
                <PitchKitView
                  bookTitle={project.title}
                  pitchKit={project.pitchKit}
                  isGeneratingPitch={isGeneratingPitch}
                  onGeneratePitch={handleGeneratePitch}
                  chatHistory={project.chatHistory}
                  isConsulting={isConsulting}
                  onAskEditor={handleAskEditor}
                />
              )}
            </div>
          </div>
        )}
      </main>

      {/* Print-only typeset book galley with Title Page, TOC & hardcover drop caps */}
      <div className="hidden print:block print-galley p-12">
        {(() => {
          const printable =
            printChapterIds && printChapterIds.length > 0
              ? project.chapters.filter((c) => printChapterIds.includes(c.id))
              : project.chapters;
          return (
            <>
              <div className="print-chapter text-center pt-48">
                <div className="w-12 h-px bg-[#A1A1AA] mx-auto mb-8" />
                <h1 className="font-serif text-4xl font-semibold mb-4">
                  {project.title || 'Untitled Manuscript'}
                </h1>
                {project.author && (
                  <p className="font-serif text-lg text-[#52525B] mt-3">{project.author}</p>
                )}
              </div>

              {printable.length > 1 && (
                <div className="print-chapter pt-20 max-w-lg mx-auto">
                  <h2 className="font-serif text-xl font-semibold text-center mb-10">
                    Contents
                  </h2>
                  <ol className="space-y-2.5 text-sm font-serif">
                    {printable.map((ch, idx) => (
                      <li
                        key={ch.id}
                        className="flex items-baseline justify-between gap-4 border-b border-[#F4F4F5] pb-1.5"
                      >
                        <span>
                          {idx + 1}. {ch.title}
                        </span>
                        <span className="font-mono text-[10px] text-[#71717A] tabular-nums">
                          {countWords(ch.content).toLocaleString()} words
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {printable.map((ch) => {
                const paras = ch.content
                  .split(/\n\s*\n/)
                  .map((p) => p.trim())
                  .filter(Boolean);
                return (
                  <div key={ch.id} className="print-chapter pt-8">
                    <div className="text-center mb-10">
                      <div className="w-8 h-px bg-[#A1A1AA] mx-auto mb-4" />
                      <h2 className="font-serif text-2xl font-semibold">{ch.title}</h2>
                    </div>
                    <div className="font-serif text-[11.5pt] leading-[1.78] max-w-[62ch] mx-auto">
                      {paras.map((para, idx) => {
                        const isDialogue = para.startsWith('"') || para.startsWith('“');
                        if (idx === 0 && !isDialogue && para.length > 1) {
                          return (
                            <p key={idx} className="mb-3 text-justify">
                              <span className="float-left text-[3.1rem] leading-[0.8] font-semibold pr-2 pt-0.5">
                                {para.charAt(0)}
                              </span>
                              {para.slice(1)}
                            </p>
                          );
                        }
                        return (
                          <p
                            key={idx}
                            className={`text-justify ${idx > 0 ? 'indent-6 mt-0.5' : ''}`}
                          >
                            {para}
                          </p>
                        );
                      })}
                    </div>
                    <div className="mt-12 text-center text-xs text-[#71717A]">✦</div>
                  </div>
                );
              })}
            </>
          );
        })()}
      </div>

      {/* Import Modal */}
      {showImport && (
        <ImportModal
          initialTitle={project.title}
          initialAuthor={project.author}
          initialGenre={project.genre}
          initialAudience={project.targetAudience}
          hasExistingChapters={hasChapters}
          onClose={() => setShowImport(false)}
          onImport={handleImport}
        />
      )}

      {/* Final Manuscript Compiler Modal */}
      {showFinalModal && (
        <FinalManuscriptModal
          project={project}
          onClose={() => setShowFinalModal(false)}
          onSelectChapter={(id) => {
            setProject((prev) => ({ ...prev, activeChapterId: id }));
            setShowAddBookPage(false);
            setView('manuscript');
          }}
          onMoveChapter={handleMoveChapter}
          onToggleFinalized={handleToggleFinalized}
          onPrintBook={handlePrintSelected}
          onRestoreBackup={handleRestoreBackup}
        />
      )}

      {/* Subtle Toast */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-[#18181B] text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-md no-print"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export type EditPassType =
  | 'bestseller'
  | 'developmental'
  | 'line'
  | 'pacing'
  | 'dialogue'
  | 'copyedit';

export type EditorPersona =
  | 'commercial-hit'
  | 'literary-prestige'
  | 'page-turner'
  | 'narrative-nonfiction';

export type EditCategory =
  | 'Hook'
  | 'Pacing'
  | "Show, Don't Tell"
  | 'Dialogue'
  | 'Voice'
  | 'Clarity'
  | 'Cut Filler'
  | 'Tension';

export type EditSeverity = 'essential' | 'high-impact' | 'polish';

export interface LineEditSuggestion {
  id: string;
  category: EditCategory;
  severity: EditSeverity;
  originalQuote: string;
  suggestedRevision: string;
  editorNote: string;
  status?: 'pending' | 'accepted' | 'dismissed';
}

export interface PacingBeat {
  label: string;
  tension: number; // 1-10
  note: string;
}

export interface EditorialScores {
  hook: number;
  pacing: number;
  voice: number;
  clarity: number;
  pageTurner: number;
  overall: number;
}

export interface ChapterAnalysis {
  verdict: string;
  executiveMemo: {
    openingStrength: string;
    biggestOpportunity: string;
    voiceAssessment: string;
    readerRetentionRisk: string;
  };
  scores: EditorialScores;
  openingHookRewrite: {
    revisedOpening: string;
    rationale: string;
  };
  closingCliffhanger: {
    revisedEnding: string;
    rationale: string;
  };
  pacingBeats: PacingBeat[];
  lineEdits: LineEditSuggestion[];
  analyzedAt: string;
  passType: EditPassType;
  persona: EditorPersona;
}

export type RewriteMode = 'polish' | 'elaborate';

export type DepthIntensity = 'subtle' | 'rich' | 'expansive';

export type DepthFocus = 'sensory' | 'interiority' | 'subtext' | 'stakes';

export interface FullRewriteResult {
  revisedText: string;
  editorialSummary: string;
  keyShifts: string[];
  originalWordCount: number;
  revisedWordCount: number;
  generatedAt: string;
  passType: EditPassType;
  mode?: RewriteMode;
  intensity?: DepthIntensity;
  focusAreas?: DepthFocus[];
  targetWordCount?: number;
  estimatedPages?: number;
}

export interface BookPitchKit {
  logline: string;
  amazonTagline: string;
  backCoverBlurb: string;
  queryHook: string;
  compAngles: Array<{
    style: string;
    positioning: string;
  }>;
  chapterTitleIdeas: string[];
  generatedAt: string;
}

export interface EditorChatMessage {
  id: string;
  role: 'user' | 'editor';
  text: string;
  timestamp: string;
}

export interface Chapter {
  id: string;
  title: string;
  content: string;
  analysis?: ChapterAnalysis;
  rewrite?: FullRewriteResult;
  notes: string;
  finalized?: boolean;
}

export interface BookProject {
  title: string;
  author: string;
  genre: string;
  targetAudience: string;
  targetChapters: number;
  targetPages: number;
  persona: EditorPersona;
  passType: EditPassType;
  chapters: Chapter[];
  activeChapterId: string;
  pitchKit?: BookPitchKit;
  chatHistory: EditorChatMessage[];
  updatedAt: string;
}

export type WorkspaceView = 'manuscript' | 'redlines' | 'full-edit' | 'pitch';

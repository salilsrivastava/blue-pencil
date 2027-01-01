import type { Chapter, EditorPersona, EditPassType } from '../types';

export const EDITOR_PERSONAS: Array<{
  id: EditorPersona;
  label: string;
  subtitle: string;
}> = [
  {
    id: 'commercial-hit',
    label: 'Bestselling Commercial',
    subtitle: 'High stakes, instant pull, mass word-of-mouth clarity',
  },
  {
    id: 'page-turner',
    label: 'Thriller & Page-Turner',
    subtitle: 'Relentless micro-tension, tight beats, cliffhanger exits',
  },
  {
    id: 'literary-prestige',
    label: 'Literary Prestige',
    subtitle: 'Sentence music, emotional subtext, surgical restraint',
  },
  {
    id: 'narrative-nonfiction',
    label: 'Narrative Nonfiction',
    subtitle: 'Vivid human scenes, commanding voice, quotable ideas',
  },
];

export const EDIT_PASSES: Array<{
  id: EditPassType;
  label: string;
  subtitle: string;
}> = [
  {
    id: 'bestseller',
    label: 'Bestseller Polish',
    subtitle: 'Full hook, pacing, and line-level engagement pass',
  },
  {
    id: 'developmental',
    label: 'Developmental',
    subtitle: 'Big-picture stakes, structure, and reader payoff',
  },
  {
    id: 'line',
    label: 'Line Edit',
    subtitle: 'Rhythm, sensory clarity, filter-word cuts, voice',
  },
  {
    id: 'pacing',
    label: 'Pacing & Tension',
    subtitle: 'Find sagging exposition and accelerate momentum',
  },
  {
    id: 'dialogue',
    label: 'Dialogue',
    subtitle: 'Subtext, distinct voices, sharper scene conflict',
  },
  {
    id: 'copyedit',
    label: 'Copyedit',
    subtitle: 'Precision, echo words, flow, and clean mechanics',
  },
];

export const DEPTH_INTENSITIES: Array<{
  id: 'subtle' | 'rich' | 'expansive';
  label: string;
  target: string;
  description: string;
}> = [
  {
    id: 'subtle',
    label: 'Subtle Grounding',
    target: '+15–25%',
    description: 'Sharper sensory details and emotional beats without lengthening scenes',
  },
  {
    id: 'rich',
    label: 'Published Depth',
    target: '+35–60%',
    description: 'Immersive atmosphere, interior thought, and natural dialogue pacing',
  },
  {
    id: 'expansive',
    label: 'Full Expansion',
    target: '+65–95%',
    description: 'Deep literary scene-building and hardcover-grade narrative texture',
  },
];

export const DEPTH_FOCUSES: Array<{
  id: 'sensory' | 'interiority' | 'subtext' | 'stakes';
  label: string;
}> = [
  { id: 'sensory', label: 'Sensory & Setting' },
  { id: 'interiority', label: 'Character Interiority' },
  { id: 'subtext', label: 'Dialogue & Subtext' },
  { id: 'stakes', label: 'Emotional Stakes' },
];

export const WORDS_PER_BOOK_PAGE = 260;

export function estimateBookPages(words: number): number {
  if (words <= 0) return 0;
  return Number((words / WORDS_PER_BOOK_PAGE).toFixed(1));
}

export function computeChapterTargetWords(targetPages: number, targetChapters: number): number {
  const safePages = Math.max(20, Number(targetPages) || 120);
  const safeChapters = Math.max(1, Number(targetChapters) || 1);
  return Math.round((safePages * WORDS_PER_BOOK_PAGE) / safeChapters);
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function estimateReadingTime(words: number): string {
  const mins = Math.max(1, Math.round(words / 240));
  return `${mins} min read`;
}

export function countParagraphs(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length;
}

export function avgSentenceLength(text: string): number {
  const words = countWords(text);
  if (!words) return 0;
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 2).length;
  if (!sentences) return words;
  return Math.round(words / sentences);
}

export function makeId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Splits raw pasted/uploaded book text into chapters when clear chapter headings exist.
 */
export function splitIntoChapters(raw: string): Array<{ title: string; content: string }> {
  const cleaned = raw.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const headingRegex =
    /(?:^|\n)(#{1,2}\s+.+|(?:CHAPTER|Chapter)\s+(?:\d+|[IVXLCDM]+|One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|Eleven|Twelve)[^\n]*|(?:PROLOGUE|Prologue|EPILOGUE|Epilogue)[^\n]*)(?=\n|$)/g;

  const matches = Array.from(cleaned.matchAll(headingRegex));
  if (matches.length < 2) {
    return [
      {
        title: matches.length === 1 ? matches[0][1].replace(/^#+\s*/, '').trim() : 'Chapter 1',
        content:
          matches.length === 1
            ? cleaned.slice((matches[0].index ?? 0) + matches[0][0].length).trim() || cleaned
            : cleaned,
      },
    ];
  }

  const chapters: Array<{ title: string; content: string }> = [];
  const firstStart = matches[0].index ?? 0;
  const frontMatter = cleaned.slice(0, firstStart).trim();
  if (frontMatter.length > 100) {
    chapters.push({ title: 'Opening', content: frontMatter });
  }

  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const title = match[1].replace(/^#+\s*/, '').trim();
    const contentStart = (match.index ?? 0) + match[0].length;
    const contentEnd = i + 1 < matches.length ? (matches[i + 1].index ?? cleaned.length) : cleaned.length;
    const content = cleaned.slice(contentStart, contentEnd).trim();
    if (content.length > 0) {
      chapters.push({ title, content });
    }
  }

  return chapters.length > 0 ? chapters : [{ title: 'Chapter 1', content: cleaned }];
}

export interface DiffToken {
  type: 'equal' | 'add' | 'remove';
  value: string;
}

/**
 * Word-level diff suitable for chapter-length prose (guards against huge inputs gracefully).
 */
export function computeWordDiff(original: string, revised: string): DiffToken[] {
  const a = original.trim().split(/(\s+)/).filter((t) => t.length > 0);
  const b = revised.trim().split(/(\s+)/).filter((t) => t.length > 0);

  // Fallback for very long chapters to keep UI snappy
  if (a.length * b.length > 1_800_000) {
    return diffByParagraph(original, revised);
  }

  const m = a.length;
  const n = b.length;
  const dp = new Uint16Array((m + 1) * (n + 1));
  const width = n + 1;

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i * width + j] = dp[(i + 1) * width + (j + 1)] + 1;
      } else {
        const down = dp[(i + 1) * width + j];
        const right = dp[i * width + (j + 1)];
        dp[i * width + j] = down >= right ? down : right;
      }
    }
  }

  const raw: DiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      raw.push({ type: 'equal', value: a[i] });
      i++;
      j++;
    } else if (dp[(i + 1) * width + j] >= dp[i * width + (j + 1)]) {
      raw.push({ type: 'remove', value: a[i] });
      i++;
    } else {
      raw.push({ type: 'add', value: b[j] });
      j++;
    }
  }
  while (i < m) raw.push({ type: 'remove', value: a[i++] });
  while (j < n) raw.push({ type: 'add', value: b[j++] });

  // Merge adjacent tokens of the same type
  const merged: DiffToken[] = [];
  for (const tok of raw) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === tok.type) {
      prev.value += tok.value;
    } else {
      merged.push({ ...tok });
    }
  }
  return merged;
}

function diffByParagraph(original: string, revised: string): DiffToken[] {
  const aParas = original.trim().split(/\n\s*\n/);
  const bParas = revised.trim().split(/\n\s*\n/);
  const max = Math.max(aParas.length, bParas.length);
  const out: DiffToken[] = [];
  for (let i = 0; i < max; i++) {
    const pA = aParas[i];
    const pB = bParas[i];
    if (pA === pB && pA !== undefined) {
      out.push({ type: 'equal', value: pA + '\n\n' });
    } else {
      if (pA !== undefined) out.push({ type: 'remove', value: pA + '\n\n' });
      if (pB !== undefined) out.push({ type: 'add', value: pB + '\n\n' });
    }
  }
  return out;
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function slugifyFilename(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'manuscript'
  );
}

export function buildSingleChapterMarkdown(bookTitle: string, chapterTitle: string, content: string): string {
  const top = bookTitle ? `*${bookTitle}*\n\n` : '';
  return `${top}# ${chapterTitle || 'Untitled Chapter'}\n\n${content.trim()}\n`;
}

export function buildSingleChapterText(chapterTitle: string, content: string): string {
  return `${chapterTitle || 'Untitled Chapter'}\n\n${content.trim()}\n`;
}

export function buildMarkdownExport(title: string, author: string, chapters: Chapter[]): string {
  const header = `# ${title || 'Untitled Manuscript'}\n${author ? `*by ${author}*\n` : ''}\n---\n\n`;
  const body = chapters
    .map((ch) => `## ${ch.title}\n\n${ch.content.trim()}\n`)
    .join('\n\n---\n\n');
  return header + body;
}

export function buildFullBookText(title: string, author: string, chapters: Chapter[]): string {
  const header = `${title || 'Untitled Manuscript'}\n${author ? `by ${author}\n` : ''}\n\n`;
  const body = chapters
    .map((ch) => `${ch.title}\n\n${ch.content.trim()}`)
    .join('\n\n\n* * *\n\n\n');
  return header + body + '\n';
}

export const SAMPLE_CHAPTER: { title: string; author: string; genre: string; chapterTitle: string; content: string } = {
  title: 'The Salt Ledger',
  author: 'Sample Draft',
  genre: 'Literary Thriller',
  chapterTitle: 'Chapter 1: Low Tide at Pier Nine',
  content: `It was a very cold and rainy Tuesday morning when Clara finally woke up and looked out the window of her small apartment near the harbor. She felt a strange sense of nervousness in her stomach as she remembered the phone call she had gotten late last night from the port authority. They had told her that her brother's boat, which had been missing for three whole years, had just been found drifting near Pier Nine.

She got dressed quickly in a dark coat and hurried down the stairs to the street. The fog was thick and it seemed like the whole town was still asleep. As she walked toward the docks, she thought about all the years she had spent wondering what really happened to Thomas. He was always reckless, always chasing some quick way to pay off the debts from their father's failed cannery, and she had always been the one left behind to clean up his messes.

When she arrived at Pier Nine, two harbor police officers were standing beside a rusted yellow trawler. One of them turned around and saw her approaching.

"Are you Clara Mercer?" the officer asked loudly.

"Yes, I am," Clara said nervously. "I got a call saying you found the Marigold."

"We did," the officer replied. He looked tired and rubbed his face with his gloved hand. "The thing is, ma'am, the engine was warm when we towed her in. And her logbook has an entry dated yesterday morning."

Clara felt shocked by what he just said. She stepped closer to the boat and saw something strange painted on the hull beneath the barnacles. It was a small red number four, freshly stenciled over the chipped white paint. Her heart started beating really fast because four was the exact number her brother used to sign every message he left her when they were kids, right before something went wrong.`,
};

import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '4mb' }));

const MODEL_NAME = 'gemini-helium';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
let heliumCooldownUntil = 0;

function isRateLimitError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;
  return (
    status === 429 ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.toLowerCase().includes('rate limit')
  );
}

function parseRetryCooldownMs(err: unknown): number {
  const msg = err instanceof Error ? err.message : String(err);
  const minMatch = msg.match(/(\d+)\s*m/i);
  const secMatch = msg.match(/(\d+)\s*s/i);
  const minutes = minMatch ? Number(minMatch[1]) : 0;
  const seconds = secMatch ? Number(secMatch[1]) : 0;
  const totalMs = (minutes * 60 + seconds) * 1000;
  if (totalMs > 0) {
    return Math.min(totalMs, 15 * 60 * 1000);
  }
  return 10 * 60 * 1000;
}

async function runEditorialInteraction(
  ai: GoogleGenAI,
  params: {
    input: string;
    system_instruction: string;
    thinking_level?: 'minimal' | 'low' | 'medium' | 'high';
    response_format?: {
      type: 'text';
      mime_type: 'application/json';
      schema: Record<string, unknown>;
    };
  }
) {
  const callModel = (model: string, omitHighThinking: boolean) => {
    const level =
      omitHighThinking && (params.thinking_level === 'high' || params.thinking_level === 'medium')
        ? 'low'
        : params.thinking_level;
    return ai.interactions.create({
      model,
      input: params.input,
      system_instruction: params.system_instruction,
      ...(level ? { generation_config: { thinking_level: level } } : {}),
      store: false,
      ...(params.response_format ? { response_format: params.response_format } : {}),
    });
  };

  if (Date.now() < heliumCooldownUntil) {
    return callModel(FALLBACK_MODEL, true);
  }

  try {
    return await callModel(MODEL_NAME, false);
  } catch (err) {
    if (isRateLimitError(err)) {
      heliumCooldownUntil = Date.now() + parseRetryCooldownMs(err);
      console.warn(
        `[gemini] ${MODEL_NAME} rate-limited; falling back to ${FALLBACK_MODEL} temporarily.`
      );
      return await callModel(FALLBACK_MODEL, true);
    }
    throw err;
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add it in the Settings > Secrets panel.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return { status: 500, message: raw };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Please check your API key in the Settings > Secrets panel.',
    };
  }
  if (isRateLimitError(err)) {
    return {
      status: 429,
      message:
        'Free-tier API quota reached for right now. Please wait a few minutes and retry, or select a billing-enabled API key in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: raw || 'Unable to complete the editorial pass right now.',
  };
}

const PERSONA_GUIDANCE: Record<string, string> = {
  'commercial-hit':
    'You are a #1 New York Times bestselling acquisitions & commercial fiction/nonfiction editor (think Penguin Random House / Crown). Obsess over immediate hooks, high stakes, emotional propulsion, razor-sharp clarity, zero drag, and broad word-of-mouth appeal.',
  'literary-prestige':
    'You are a senior literary editor at Farrar, Straus and Giroux / Graywolf Press. Preserve sentence music, subtext, thematic resonance, surprising imagery, and emotional honesty while cutting preciousness and indulgent throat-clearing.',
  'page-turner':
    'You are a master thriller and suspense editor (think Gillian Flynn / Blake Crouch tier). Maximize micro-tension in every paragraph, sharpen chapter endings with unresolved questions, tighten action beats, eliminate passive drag, and engineer compulsive one-more-page momentum.',
  'narrative-nonfiction':
    'You are a bestselling narrative nonfiction editor (think Malcolm Gladwell / Morgan Housel / Susan Orlean). Strengthen the central argument, turn abstract explanations into vivid human scenes, vary sentence cadence for authority, and make ideas unforgettable and quotable.',
};

const PASS_GUIDANCE: Record<string, string> = {
  bestseller:
    'Run a comprehensive Bestseller Polish Pass combining developmental hook/stakes critique with surgical line-level editing for engagement and propulsion.',
  developmental:
    'Focus primarily on story structure, reader stakes, character/reader empathy, opening premise tension, scene payoff, and chapter-ending momentum.',
  line:
    'Focus on prose rhythm, verb strength, sensory specificity, cutting filter words ("felt", "saw", "seemed", "began to", "just", "very"), eliminating redundancy, and sharpening imagery.',
  pacing:
    'Focus ruthlessly on momentum: detect sagging exposition, long flat blocks, stalled dialogue, repetitive beats, and opportunities to accelerate or create deliberate breathing room before impact.',
  dialogue:
    'Focus on subtext, natural spoken cadence, distinct character voices, action beats replacing clunky dialogue tags, and conflict inside every exchange.',
  copyedit:
    'Focus on precision, grammar, syntax, consistency, awkward phrasing, echo words, weak transitions, and effortless sentence flow while keeping the author voice intact.',
};

function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

// POST /api/edit/analyze — Deep editorial letter, scores, pacing beats & verbatim line redlines
app.post('/api/edit/analyze', async (req, res) => {
  try {
    const {
      chapterTitle = 'Untitled Chapter',
      chapterText = '',
      bookTitle = '',
      genre = 'General Fiction',
      targetAudience = 'Adult commercial readers',
      persona = 'commercial-hit',
      passType = 'bestseller',
    } = req.body ?? {};

    if (!String(chapterText).trim() || countWords(String(chapterText)) < 20) {
      return res.status(400).json({
        error: 'Please enter at least 20 words in the chapter before running an editorial pass.',
      });
    }

    const ai = getClient();
    const personaPrompt = PERSONA_GUIDANCE[persona] ?? PERSONA_GUIDANCE['commercial-hit'];
    const passPrompt = PASS_GUIDANCE[passType] ?? PASS_GUIDANCE.bestseller;

    const systemInstruction = `${personaPrompt}

${passPrompt}

You are editing a real author's manuscript with total candor, warmth, and surgical mastery. Never give vague praise or generic writing-101 advice. Speak directly to the actual text on the page.

CRITICAL RULES FOR lineEdits:
1. Provide 8 to 14 high-impact line edits (fewer only if the text is very short).
2. Every \`originalQuote\` MUST be an EXACT, verbatim substring copied character-for-character from the chapter text (including punctuation and capitalization) so the app can highlight and replace it inline. Keep each quote concise (roughly 6–40 words, a single sentence or tight clause).
3. Every \`suggestedRevision\` must be immediately publishable, noticeably more gripping or precise, and preserve the author's unique voice.
4. Every \`editorNote\` must concisely explain the craft reason a top-tier editor makes this change (e.g., cutting a filter word, restoring subtext, breaking an info-dump, sharpening the cadence).
5. \`pacingBeats\` must contain 5 to 8 sequential beats covering the arc of the chapter from opening to close, with \`tension\` rated 1–10.
6. \`scores\` must be honest, calibrated editorial scores (1–100) reflecting real commercial engagement — do not inflate scores to be polite. Most rough drafts score 52–74; polished drafts score 78–88; extraordinary publishable chapters score 89+.
7. \`openingHookRewrite.revisedOpening\` should dramatically improve the first paragraph's pull while keeping the author's core facts/characters/world intact.
8. \`closingCliffhanger.revisedEnding\` should give the chapter a sharper lingering beat or forward-pulling hook.`;

    const prompt = `Book Title: ${bookTitle || 'Untitled Manuscript'}
Genre: ${genre}
Target Audience: ${targetAudience}
Chapter: ${chapterTitle}
Word Count: ${countWords(String(chapterText))}

--- CHAPTER TEXT START ---
${String(chapterText).slice(0, 45000)}
--- CHAPTER TEXT END ---`;

    const interaction = await runEditorialInteraction(ai, {
      input: prompt,
      system_instruction: systemInstruction,
      thinking_level: 'medium',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            verdict: {
              type: 'string',
              description:
                'Short 3-6 word publishing verdict, e.g. "Strong Concept, Needs Tightening" or "Ready for Line Polish"',
            },
            executiveMemo: {
              type: 'object',
              properties: {
                openingStrength: {
                  type: 'string',
                  description: 'Direct assessment of what works on the page and hooks the reader.',
                },
                biggestOpportunity: {
                  type: 'string',
                  description: 'The single highest-leverage change to elevate commercial appeal.',
                },
                voiceAssessment: {
                  type: 'string',
                  description: 'Candid note on narrative voice, rhythm, and tonal consistency.',
                },
                readerRetentionRisk: {
                  type: 'string',
                  description: 'Exact spot or habit most likely to cause a reader to put the book down.',
                },
              },
              required: [
                'openingStrength',
                'biggestOpportunity',
                'voiceAssessment',
                'readerRetentionRisk',
              ],
            },
            scores: {
              type: 'object',
              properties: {
                hook: { type: 'integer' },
                pacing: { type: 'integer' },
                voice: { type: 'integer' },
                clarity: { type: 'integer' },
                pageTurner: { type: 'integer' },
                overall: { type: 'integer' },
              },
              required: ['hook', 'pacing', 'voice', 'clarity', 'pageTurner', 'overall'],
            },
            openingHookRewrite: {
              type: 'object',
              properties: {
                revisedOpening: { type: 'string' },
                rationale: { type: 'string' },
              },
              required: ['revisedOpening', 'rationale'],
            },
            closingCliffhanger: {
              type: 'object',
              properties: {
                revisedEnding: { type: 'string' },
                rationale: { type: 'string' },
              },
              required: ['revisedEnding', 'rationale'],
            },
            pacingBeats: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  tension: { type: 'integer' },
                  note: { type: 'string' },
                },
                required: ['label', 'tension', 'note'],
              },
            },
            lineEdits: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  category: {
                    type: 'string',
                    enum: [
                      'Hook',
                      'Pacing',
                      "Show, Don't Tell",
                      'Dialogue',
                      'Voice',
                      'Clarity',
                      'Cut Filler',
                      'Tension',
                    ],
                  },
                  severity: {
                    type: 'string',
                    enum: ['essential', 'high-impact', 'polish'],
                  },
                  originalQuote: { type: 'string' },
                  suggestedRevision: { type: 'string' },
                  editorNote: { type: 'string' },
                },
                required: [
                  'id',
                  'category',
                  'severity',
                  'originalQuote',
                  'suggestedRevision',
                  'editorNote',
                ],
              },
            },
          },
          required: [
            'verdict',
            'executiveMemo',
            'scores',
            'openingHookRewrite',
            'closingCliffhanger',
            'pacingBeats',
            'lineEdits',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return res.status(502).json({ error: 'The editor returned an empty response. Please try again.' });
    }

    const parsed = JSON.parse(rawText);
    const normalizedEdits = (Array.isArray(parsed.lineEdits) ? parsed.lineEdits : []).map(
      (edit: Record<string, unknown>, idx: number) => ({
        ...edit,
        id: typeof edit.id === 'string' && edit.id.trim() ? edit.id : `edit-${idx + 1}`,
        status: 'pending',
      })
    );

    return res.json({
      ...parsed,
      lineEdits: normalizedEdits,
      analyzedAt: new Date().toISOString(),
      passType,
      persona,
    });
  } catch (err) {
    console.error('[analyze error]', err);
    const formatted = formatApiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

// POST /api/edit/rewrite — Full line-edit or story-locked chapter elaboration
app.post('/api/edit/rewrite', async (req, res) => {
  try {
    const {
      chapterTitle = 'Untitled Chapter',
      chapterText = '',
      bookTitle = '',
      genre = 'General Fiction',
      targetAudience = 'Adult commercial readers',
      persona = 'commercial-hit',
      passType = 'bestseller',
      customDirection = '',
      mode = 'polish',
      intensity = 'rich',
      focusAreas = ['sensory', 'interiority', 'subtext'],
      targetChapters = 18,
      targetPages = 130,
      targetChapterWords = 0,
    } = req.body ?? {};

    const originalWords = countWords(String(chapterText));
    if (!String(chapterText).trim() || originalWords < 15) {
      return res.status(400).json({
        error: 'Please enter at least 15 words to generate a full editorial rewrite.',
      });
    }

    const ai = getClient();
    const personaPrompt = PERSONA_GUIDANCE[persona] ?? PERSONA_GUIDANCE['commercial-hit'];
    const passPrompt = PASS_GUIDANCE[passType] ?? PASS_GUIDANCE.bestseller;

    const isElaborate = mode === 'elaborate';
    const numericTargetWords = Math.max(0, Math.round(Number(targetChapterWords) || 0));
    const useLengthTarget = isElaborate && numericTargetWords >= 300;
    const minTarget = Math.round(numericTargetWords * 0.95);
    const maxTarget = Math.round(numericTargetWords * 1.15);
    const targetChapterPages = (numericTargetWords / 260).toFixed(1);

    const intensityMap: Record<string, string> = {
      subtle:
        'Target a subtle expansion of roughly 15% to 25% more words than the original—sharpening atmosphere, concrete sensory anchors, and physical micro-reactions while staying brisk.',
      rich:
        'Target a rich, professionally published expansion of roughly 35% to 60% more words than the original—deepening scene texture, character interiority, natural pauses inside dialogue, and emotional resonance.',
      expansive:
        'Target a full literary hardcover expansion of roughly 65% to 95% more words than the original—letting pivotal moments breathe with immersive sensory setting, layered inner conflict, nuanced body language, and rhythmic cadence.',
    };

    const lengthTargetBlock = useLengthTarget
      ? `FULL-BOOK LENGTH MANDATE (CRITICAL):
- This chapter is part of a ${targetChapters}-chapter book targeting ${targetPages}+ printed trade paperback pages (~260 words/page).
- Your elaboration MUST bring this chapter to **${minTarget.toLocaleString()}–${maxTarget.toLocaleString()} words** (approximately ${targetChapterPages} printed book pages) so the finished ${targetChapters}-chapter manuscript reads like a substantial, full-length published book—never a short booklet.
- How to achieve this length naturally with ZERO fluff or repetition:
  1. Unfold every existing beat into a fully lived, cinematic scene rather than rushing past it in summary.
  2. Anchor each moment in spatial geography, shifting light, sound, weather, textures, and small human props.
  3. Let dialogue exchanges breathe with pauses, glances, physical business, and unspoken subtext.
  4. Deepen the viewpoint character's inner logic, emotional hesitation, fleeting memories consistent with the story, and quiet contradictions.
  5. Give transitions and scene endings room to land with authentic literary weight.`
      : intensityMap[intensity] ?? intensityMap.rich;

    const focusMap: Record<string, string> = {
      sensory:
        'Sensory & Setting: Ground every scene in concrete, lived-in details (light, temperature, sound, texture, smell, spatial blocking) instead of generic backdrop labels.',
      interiority:
        'Character Interiority: Deepen the viewpoint character’s unspoken thoughts, quiet memories, contradictions, and visceral physical reactions so readers inhabit their skin.',
      subtext:
        'Dialogue & Subtext: Layer exchanges with telling silences, interruptions, gesture beats, and what characters refuse to say aloud—replace flat tags with active behavior.',
      stakes:
        'Emotional Stakes: Clarify what is genuinely at risk beneath the surface of each beat so tension hums quietly and every transition pulls forward.',
    };

    const selectedFocus = Array.isArray(focusAreas) && focusAreas.length > 0
      ? focusAreas
          .map((f: string) => focusMap[f])
          .filter(Boolean)
          .map((line: string) => `- ${line}`)
          .join('\n')
      : Object.values(focusMap)
          .map((line) => `- ${line}`)
          .join('\n');

    const systemInstruction = isElaborate
      ? `${personaPrompt}

You are preparing this chapter for a flagship hardcover publication by elaborating and deepening the author's draft while keeping the story EXACTLY the same.

NON-NEGOTIABLE STORY LOCK:
1. Preserve EVERY plot event, character name, relationship, setting fact, timeline sequence, revelation, and ending outcome from the original chapter in the exact same order.
2. Do NOT invent new plot twists, new characters, new subplots, or change what happens. Only enrich *how vividly, deeply, and professionally* the existing story unfolds on the page.

PUBLICATION-GRADE ELABORATION GOALS:
${lengthTargetBlock}

Focus areas requested by the author:
${selectedFocus}

CRAFT & ANTI-CLICHÉ STANDARDS:
- Write prose that reads like an acclaimed, professionally copyedited book in print: effortless rhythm, varied sentence lengths (mixing lean declarative lines with lyrical longer arcs), crisp active verbs, natural spoken dialogue, and authentic emotional restraint.
- Replace hurried summaries ("she felt scared", "he walked quickly") with vivid, concrete lived moments—without slowing momentum into purple padding.
- Strictly avoid AI clichés ("shiver down her spine", "symphony of", "tapestry", "unbeknownst", "a testament to", "eyes widened", "breath caught", "weight of the world", "palpable tension", "echoed through", "let out a breath she didn't know she was holding").
- Use clean blank-line paragraph breaks (\n\n). Do NOT put markdown headings, chapter titles, or editor commentary inside \`revisedText\`.
- Return strictly valid JSON with \`revisedText\`, \`editorialSummary\`, and \`keyShifts\` (4–6 concrete notes describing exactly where depth and publishable craft were added).`
      : `${personaPrompt}

${passPrompt}

You are performing a direct line-edit rewrite on the author's chapter.
RULES:
1. Keep ALL plot points, facts, character names, relationships, world rules, and the author's authentic voice intact.
2. Do NOT add generic AI clichés (avoid "shiver down her spine", "symphony of", "tapestry", "unbeknownst", "a testament to", "eyes widened", "breath caught", "weight of the world").
3. Vary sentence length deliberately for rhythm. Cut filler words, throat-clearing, and redundant modifiers. Replace telling with grounded, specific showing.
4. Preserve paragraph breaks cleanly using blank lines (\n\n). Do NOT include markdown headers or commentary inside \`revisedText\`.
5. Return strictly valid JSON with \`revisedText\`, \`editorialSummary\`, and \`keyShifts\` (3–5 concrete bullet statements describing what improved).`;

    const prompt = `Book Title: ${bookTitle || 'Untitled Manuscript'}
Genre: ${genre}
Target Audience: ${targetAudience}
Chapter: ${chapterTitle}
Original Word Count: ${originalWords} words
Book Scope: ${targetChapters} chapters targeting ${targetPages}+ printed pages
${useLengthTarget ? `Target Length For This Chapter: ${minTarget}–${maxTarget} words (~${targetChapterPages} printed pages)\n` : ''}Mode: ${isElaborate ? `Elaborate & Add Depth (${intensity})` : 'Line Edit & Tighten'}
${customDirection ? `Author's specific direction: ${customDirection}\n` : ''}
--- ORIGINAL CHAPTER ---
${String(chapterText).slice(0, 45000)}
--- END ORIGINAL CHAPTER ---`;

    const interaction = await runEditorialInteraction(ai, {
      input: prompt,
      system_instruction: systemInstruction,
      thinking_level: useLengthTarget && numericTargetWords >= 1600 ? 'high' : 'medium',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            revisedText: { type: 'string' },
            editorialSummary: { type: 'string' },
            keyShifts: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['revisedText', 'editorialSummary', 'keyShifts'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return res.status(502).json({ error: 'The editor returned an empty rewrite. Please try again.' });
    }

    const parsed = JSON.parse(rawText);
    const revisedWords = countWords(String(parsed.revisedText || ''));
    return res.json({
      revisedText: String(parsed.revisedText || ''),
      editorialSummary: String(parsed.editorialSummary || ''),
      keyShifts: Array.isArray(parsed.keyShifts) ? parsed.keyShifts : [],
      originalWordCount: originalWords,
      revisedWordCount: revisedWords,
      generatedAt: new Date().toISOString(),
      passType,
      mode: isElaborate ? 'elaborate' : 'polish',
      intensity: isElaborate ? intensity : undefined,
      focusAreas: isElaborate ? focusAreas : undefined,
      targetWordCount: useLengthTarget ? numericTargetWords : undefined,
      estimatedPages: Number((revisedWords / 260).toFixed(1)),
    });
  } catch (err) {
    console.error('[rewrite error]', err);
    const formatted = formatApiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

// POST /api/edit/blurb — Bestseller positioning & pitch kit
app.post('/api/edit/blurb', async (req, res) => {
  try {
    const {
      bookTitle = 'Untitled Book',
      author = 'Author',
      genre = 'General Fiction',
      targetAudience = 'Adult readers',
      persona = 'commercial-hit',
      sampleText = '',
    } = req.body ?? {};

    if (!String(sampleText).trim() || countWords(String(sampleText)) < 25) {
      return res.status(400).json({
        error: 'Add at least a short chapter excerpt so the pitch kit reflects your real book.',
      });
    }

    const ai = getClient();
    const personaPrompt = PERSONA_GUIDANCE[persona] ?? PERSONA_GUIDANCE['commercial-hit'];

    const interaction = await runEditorialInteraction(ai, {
      input: `Book Title: ${bookTitle}
Author: ${author}
Genre: ${genre}
Target Audience: ${targetAudience}

Excerpt from manuscript:
${String(sampleText).slice(0, 28000)}`,
      system_instruction: `${personaPrompt}

Write a commercially lethal publishing pitch kit grounded strictly in the provided manuscript excerpt. Avoid hype clichés and hollow adjectives ("gripping masterpiece", "unforgettable journey"). Write clean, concrete, curiosity-driven copy that sells books.`,
      thinking_level: 'low',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            logline: { type: 'string' },
            amazonTagline: { type: 'string' },
            backCoverBlurb: { type: 'string' },
            queryHook: { type: 'string' },
            compAngles: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  style: { type: 'string' },
                  positioning: { type: 'string' },
                },
                required: ['style', 'positioning'],
              },
            },
            chapterTitleIdeas: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: [
            'logline',
            'amazonTagline',
            'backCoverBlurb',
            'queryHook',
            'compAngles',
            'chapterTitleIdeas',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return res.status(502).json({ error: 'Unable to generate pitch kit. Please try again.' });
    }

    const parsed = JSON.parse(rawText);
    return res.json({
      ...parsed,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[blurb error]', err);
    const formatted = formatApiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

// POST /api/edit/consult — Direct craft Q&A with the senior editor
app.post('/api/edit/consult', async (req, res) => {
  try {
    const {
      question = '',
      chapterTitle = '',
      chapterText = '',
      bookTitle = '',
      genre = '',
      persona = 'commercial-hit',
      history = [],
    } = req.body ?? {};

    if (!String(question).trim()) {
      return res.status(400).json({ error: 'Please ask a specific question for your editor.' });
    }

    const ai = getClient();
    const personaPrompt = PERSONA_GUIDANCE[persona] ?? PERSONA_GUIDANCE['commercial-hit'];

    const priorTurns = Array.isArray(history)
      ? history
          .slice(-8)
          .map((m: { role?: string; text?: string }) =>
            `${m.role === 'user' ? 'Author' : 'Editor'}: ${String(m.text || '').slice(0, 1500)}`
          )
          .join('\n\n')
      : '';

    const prompt = `Book: ${bookTitle || 'Untitled'} (${genre || 'Unspecified genre'})
Active Chapter: ${chapterTitle || 'None'}

Excerpt context:
${String(chapterText).slice(0, 18000)}

${priorTurns ? `Conversation so far:\n${priorTurns}\n\n` : ''}Author's question: ${String(question).trim()}`;

    const interaction = await runEditorialInteraction(ai, {
      input: prompt,
      system_instruction: `${personaPrompt}

Answer the author directly in concise, candid, practical editorial prose (120–280 words unless they ask for examples). Reference exact moments, lines, or dynamics from their excerpt whenever available. No fluff, no sycophancy.`,
      thinking_level: 'low',
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      return res.status(502).json({ error: 'The editor could not generate a response. Please retry.' });
    }

    return res.json({ reply });
  } catch (err) {
    console.error('[consult error]', err);
    const formatted = formatApiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

// Mount Vite in development or serve built dist/ in production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Blue Pencil server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

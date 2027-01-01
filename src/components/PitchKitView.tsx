import { useState } from 'react';
import { Copy, Loader2, Send } from 'lucide-react';
import type { BookPitchKit, EditorChatMessage } from '../types';

interface PitchKitViewProps {
  bookTitle: string;
  pitchKit?: BookPitchKit;
  isGeneratingPitch: boolean;
  onGeneratePitch: () => void;
  chatHistory: EditorChatMessage[];
  isConsulting: boolean;
  onAskEditor: (question: string) => void;
}

const STARTER_QUESTIONS = [
  'Where would a literary agent stop reading my first chapter?',
  'Is my main character compelling enough to carry a whole book?',
  'Give me 3 stronger opening lines for this chapter.',
  'How can I make the dialogue sound sharper and less on-the-nose?',
];

export default function PitchKitView({
  bookTitle,
  pitchKit,
  isGeneratingPitch,
  onGeneratePitch,
  chatHistory,
  isConsulting,
  onAskEditor,
}: PitchKitViewProps) {
  const [question, setQuestion] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  function copyText(key: string, text: string) {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  }

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || isConsulting) return;
    onAskEditor(trimmed);
    setQuestion('');
  }

  return (
    <div className="max-w-[1120px] mx-auto px-6 md:px-10 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* Left: Commercial pitch kit */}
      <div className="lg:col-span-7 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#E4E4E7]">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#18181B]">
              Commercial Pitch Kit
            </h2>
            <p className="text-sm text-[#52525B] mt-0.5">
              Positioning copy for {bookTitle || 'your book'} built directly from your manuscript pages.
            </p>
          </div>
          <button
            type="button"
            disabled={isGeneratingPitch}
            onClick={onGeneratePitch}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {isGeneratingPitch ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Drafting Pitch...
              </>
            ) : pitchKit ? (
              'Regenerate Kit'
            ) : (
              'Generate Pitch Kit'
            )}
          </button>
        </div>

        {!pitchKit && !isGeneratingPitch && (
          <div className="bg-white border border-[#E4E4E7] rounded-xl p-10 text-center">
            <p className="font-serif text-lg text-[#18181B] mb-2">
              Ready to test how your book sells on the shelf?
            </p>
            <p className="text-sm text-[#52525B] max-w-md mx-auto leading-relaxed">
              Generate a commercial logline, Amazon hook tagline, back-cover blurb, agent query hook, and comp positioning angles.
            </p>
          </div>
        )}

        {isGeneratingPitch && !pitchKit && (
          <div className="bg-white border border-[#E4E4E7] rounded-xl p-12 text-center">
            <Loader2 className="w-6 h-6 text-[#1D4ED8] animate-spin mx-auto mb-3" />
            <p className="text-sm text-[#52525B]">Crafting commercial positioning copy...</p>
          </div>
        )}

        {pitchKit && (
          <div className="space-y-5">
            {[
              { key: 'tagline', label: 'Amazon / Retail Tagline', body: pitchKit.amazonTagline, serif: true },
              { key: 'logline', label: 'One-Sentence Logline', body: pitchKit.logline, serif: false },
              { key: 'blurb', label: 'Back-Cover Jacket Copy', body: pitchKit.backCoverBlurb, serif: true },
              { key: 'query', label: 'Agent Query Hook', body: pitchKit.queryHook, serif: false },
            ].map((item) => (
              <div key={item.key} className="bg-white border border-[#E4E4E7] rounded-xl p-6">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold text-[#52525B]">{item.label}</h3>
                  <button
                    type="button"
                    onClick={() => copyText(item.key, item.body)}
                    className="inline-flex items-center gap-1 text-xs text-[#71717A] hover:text-[#18181B]"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedKey === item.key ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p
                  className={
                    item.serif
                      ? 'font-serif text-[17px] leading-[1.7] text-[#18181B] whitespace-pre-wrap'
                      : 'text-sm leading-relaxed text-[#3F3F46] whitespace-pre-wrap'
                  }
                >
                  {item.body}
                </p>
              </div>
            ))}

            {pitchKit.compAngles.length > 0 && (
              <div className="bg-white border border-[#E4E4E7] rounded-xl p-6">
                <h3 className="text-xs font-semibold text-[#52525B] mb-4">
                  Market Positioning &amp; Comp Angles
                </h3>
                <div className="space-y-4">
                  {pitchKit.compAngles.map((angle, idx) => (
                    <div
                      key={idx}
                      className={idx > 0 ? 'pt-4 border-t border-[#F4F4F5]' : undefined}
                    >
                      <p className="text-sm font-semibold text-[#18181B] mb-1">{angle.style}</p>
                      <p className="text-sm text-[#52525B] leading-relaxed">{angle.positioning}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {pitchKit.chapterTitleIdeas.length > 0 && (
              <div className="bg-white border border-[#E4E4E7] rounded-xl p-6">
                <h3 className="text-xs font-semibold text-[#52525B] mb-3">
                  Alternative Chapter &amp; Section Titles
                </h3>
                <ul className="space-y-1.5 text-sm font-serif text-[#18181B]">
                  {pitchKit.chapterTitleIdeas.map((t, idx) => (
                    <li key={idx} className="flex items-baseline gap-2.5">
                      <span className="font-mono text-xs text-[#A1A1AA] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: Direct Senior Editor Q&A */}
      <aside className="lg:col-span-5">
        <div className="bg-white border border-[#E4E4E7] rounded-xl flex flex-col h-[640px] lg:sticky lg:top-20">
          <div className="px-5 py-4 border-b border-[#E4E4E7]">
            <h3 className="text-sm font-semibold text-[#18181B]">Ask Your Editor</h3>
            <p className="text-xs text-[#71717A] mt-0.5">
              Discuss stakes, character arc, pacing, or reader pull on the active chapter
            </p>
          </div>

          <div className="flex-1 overflow-y-auto editorial-scroll p-5 space-y-4">
            {chatHistory.length === 0 ? (
              <div className="space-y-2.5">
                <p className="text-xs text-[#71717A] mb-3">Suggested craft questions:</p>
                {STARTER_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onAskEditor(q)}
                    className="w-full text-left px-3.5 py-2.5 text-xs leading-relaxed text-[#3F3F46] bg-[#F8F9FA] hover:bg-[#EFF6FF] hover:text-[#1E3A8A] border border-[#E4E4E7] rounded-lg transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            ) : (
              chatHistory.map((msg) => (
                <div
                  key={msg.id}
                  className={
                    msg.role === 'user'
                      ? 'ml-8 bg-[#F4F4F5] rounded-lg px-3.5 py-2.5 text-sm text-[#18181B]'
                      : 'mr-4 text-sm leading-relaxed text-[#3F3F46] whitespace-pre-wrap'
                  }
                >
                  {msg.role === 'editor' && (
                    <p className="text-[11px] font-semibold text-[#1D4ED8] mb-1">Senior Editor</p>
                  )}
                  {msg.text}
                </div>
              ))
            )}
            {isConsulting && (
              <div className="flex items-center gap-2 text-xs text-[#71717A]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1D4ED8]" />
                Reading excerpt &amp; replying...
              </div>
            )}
          </div>

          <form onSubmit={handleSend} className="p-4 border-t border-[#E4E4E7] flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about your chapter..."
              className="flex-1 min-w-0 px-3 py-2 text-sm bg-[#FAFAFA] border border-[#E4E4E7] rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
            />
            <button
              type="submit"
              disabled={!question.trim() || isConsulting}
              aria-label="Send question"
              className="px-3 py-2 text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-lg transition-colors shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </aside>
    </div>
  );
}

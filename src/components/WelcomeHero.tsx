import { Upload, FileText } from 'lucide-react';

interface WelcomeHeroProps {
  onImportClick: () => void;
  onStartBlank: () => void;
  onLoadSample: () => void;
  onReturnToDraft?: () => void;
  currentBookTitle?: string;
}

const HERO_IMAGE = `${import.meta.env.BASE_URL}src/assets/images/editorial_manuscript_desk_1798737001724.jpg`;

export default function WelcomeHero({
  onImportClick,
  onStartBlank,
  onLoadSample,
  onReturnToDraft,
  currentBookTitle,
}: WelcomeHeroProps) {
  return (
    <div className="max-w-[1200px] mx-auto px-6 md:px-10 py-12 md:py-20">
      {onReturnToDraft && (
        <div className="mb-8">
          <button
            type="button"
            onClick={onReturnToDraft}
            className="text-sm font-medium text-[#52525B] hover:text-[#1D4ED8] transition-colors inline-flex items-center gap-1.5"
          >
            <span aria-hidden="true">←</span>
            Back to {currentBookTitle ? `“${currentBookTitle}”` : 'your current manuscript'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        {/* Left editorial column */}
        <div className="lg:col-span-6 flex flex-col justify-center">
          <p className="text-xs font-medium tracking-wider text-[#1D4ED8] mb-5">
            Senior Acquisitions &amp; Line Editing Studio
          </p>
          <h1 className="font-serif text-[clamp(2.4rem,4.2vw,3.75rem)] leading-[1.08] font-semibold tracking-tight text-[#18181B] mb-6">
            Turn a promising draft into a book readers cannot put down.
          </h1>
          <p className="text-base md:text-[17px] leading-relaxed text-[#52525B] max-w-[52ch] mb-9">
            Upload a <span className="font-mono text-[14px]">.txt</span> or{' '}
            <span className="font-mono text-[14px]">.md</span> file—or copy and paste directly from
            Google Docs or Word—for candid developmental feedback, blue-pencil line edits, pacing
            curves, and publication-ready rewrites.
          </p>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onImportClick}
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-4 h-4" />
              Import or Paste Book
            </button>
            <button
              type="button"
              onClick={onStartBlank}
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#18181B] bg-white border border-[#E4E4E7] hover:bg-[#F4F4F5] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <FileText className="w-4 h-4" />
              Write First Chapter
            </button>
          </div>

          <div className="mt-5">
            <button
              type="button"
              onClick={onLoadSample}
              className="text-sm text-[#52525B] hover:text-[#1D4ED8] underline underline-offset-4 decoration-[#D4D4D8] hover:decoration-[#1D4ED8] transition-colors"
            >
              Or test drive with a sample thriller chapter
            </button>
          </div>
        </div>

        {/* Right visual column — matched height */}
        <div className="lg:col-span-6">
          <div className="relative h-full min-h-[300px] lg:min-h-[440px] rounded-xl overflow-hidden bg-[#E4E4E7] border border-[#E4E4E7]">
            <img
              src={HERO_IMAGE}
              alt="Printed manuscript pages on a pale stone editor desk with a blue editing pencil and brass pen"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
        </div>
      </div>

      {/* Full-width quiet capabilities strip */}
      <div className="mt-16 pt-10 border-t border-[#E4E4E7] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <p className="font-mono text-xs text-[#71717A] mb-2">01</p>
          <h3 className="text-sm font-semibold text-[#18181B] mb-1.5">Editorial Letter &amp; Hooks</h3>
          <p className="text-sm leading-relaxed text-[#52525B]">
            Diagnose where readers lean in and where they drift away, plus sharper openings and chapter endings.
          </p>
        </div>
        <div>
          <p className="font-mono text-xs text-[#71717A] mb-2">02</p>
          <h3 className="text-sm font-semibold text-[#18181B] mb-1.5">One-Click Line Redlines</h3>
          <p className="text-sm leading-relaxed text-[#52525B]">
            Every cut, rhythm tweak, and subtext upgrade links directly to your exact sentence for instant acceptance.
          </p>
        </div>
        <div>
          <p className="font-mono text-xs text-[#71717A] mb-2">03</p>
          <h3 className="text-sm font-semibold text-[#18181B] mb-1.5">Tracked Full Rewrites</h3>
          <p className="text-sm leading-relaxed text-[#52525B]">
            Compare your draft against a full voice-preserving edit in red/blue tracked changes or side by side.
          </p>
        </div>
        <div>
          <p className="font-mono text-xs text-[#71717A] mb-2">04</p>
          <h3 className="text-sm font-semibold text-[#18181B] mb-1.5">Commercial Pitch Kit</h3>
          <p className="text-sm leading-relaxed text-[#52525B]">
            Generate sharp back-cover copy, query hooks, and comp positioning built directly from your manuscript.
          </p>
        </div>
      </div>
    </div>
  );
}

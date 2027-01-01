import { useState } from 'react';
import type { PacingBeat } from '../types';

interface PacingArcChartProps {
  beats: PacingBeat[];
}

export default function PacingArcChart({ beats }: PacingArcChartProps) {
  const [activeIdx, setActiveIdx] = useState<number>(0);

  if (!beats || beats.length === 0) return null;

  const width = 760;
  const height = 210;
  const padLeft = 36;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const points = beats.map((beat, i) => {
    const x =
      beats.length === 1 ? padLeft + plotW / 2 : padLeft + (i / (beats.length - 1)) * plotW;
    const clamped = Math.max(1, Math.min(10, beat.tension));
    const y = padTop + ((10 - clamped) / 9) * plotH;
    return { x, y, beat, i };
  });

  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    points.length > 1
      ? `M ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} ` +
        points.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') +
        ` L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const active = points[Math.min(activeIdx, points.length - 1)];

  return (
    <div className="bg-white border border-[#E4E4E7] rounded-xl p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-[#18181B]">Chapter Tension &amp; Momentum</h3>
          <p className="text-xs text-[#71717A] mt-0.5">
            Select any beat to inspect where reader engagement rises or drags
          </p>
        </div>
        <span className="font-mono text-xs text-[#52525B] tabular-nums">
          Scale 1–10
        </span>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[520px] h-auto"
          role="img"
          aria-label="Chapter tension and pacing line chart"
        >
          {/* Subtle hairline gridlines */}
          {[2, 5, 8, 10].map((val) => {
            const y = padTop + ((10 - val) / 9) * plotH;
            return (
              <g key={val}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E4E4E7"
                  strokeDasharray={val === 10 ? undefined : '3 3'}
                />
                <text
                  x={padLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[#A1A1AA]"
                  fontSize="11"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {areaPath && <path d={areaPath} fill="#1D4ED8" fillOpacity="0.06" />}

          {points.length > 1 && (
            <polyline
              fill="none"
              stroke="#1D4ED8"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={polyline}
            />
          )}

          {points.map((p) => {
            const isActive = p.i === active.i;
            const shortLabel =
              p.beat.label.length > 14 ? p.beat.label.slice(0, 13) + '…' : p.beat.label;
            return (
              <g
                key={p.i}
                onMouseEnter={() => setActiveIdx(p.i)}
                onClick={() => setActiveIdx(p.i)}
                className="cursor-pointer"
              >
                <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isActive ? 6 : 4}
                  fill={isActive ? '#1D4ED8' : '#FFFFFF'}
                  stroke="#1D4ED8"
                  strokeWidth="2"
                />
                <text
                  x={p.x}
                  y={height - 14}
                  textAnchor="middle"
                  fontSize="11"
                  className={isActive ? 'fill-[#18181B] font-medium' : 'fill-[#71717A]'}
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {shortLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {active && (
        <div className="mt-4 pt-4 border-t border-[#E4E4E7] flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span className="text-sm font-semibold text-[#18181B]">{active.beat.label}</span>
          <span className="font-mono text-xs text-[#1D4ED8] tabular-nums">
            Tension {active.beat.tension}/10
          </span>
          <p className="text-sm text-[#52525B] w-full mt-1 leading-relaxed">{active.beat.note}</p>
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { ArrowRight, Eye } from 'lucide-react';

type EyeShape = 'almond' | 'hooded' | 'round' | 'monolid';
type LashStyle = 'classic' | 'hybrid' | 'volume' | 'anime';
type CurlChoice = 'C' | 'CC' | 'D';

const RECOMMENDATIONS: Record<
  LashStyle,
  {
    name: string;
    map: string;
    productSlug: string;
    productLabel: string;
    density: number;
    spiky?: boolean;
  }
> = {
  classic: {
    name: 'Natural Cashmere Classic (1:1)',
    map: '8mm · 9mm · 10mm · 11mm · 10mm',
    productSlug: 'cashmere-classic-lashes-matte-black',
    productLabel: 'Shop Cashmere Classic Tray',
    density: 14,
  },
  hybrid: {
    name: 'Soft Textured Hybrid (3D–5D Mix)',
    map: '9mm · 10mm · 12mm · 11mm · 10mm',
    productSlug: 'premade-volume-fans-short-stem-dark-brown',
    productLabel: 'Shop Dark Brown Short Stem Fans',
    density: 22,
  },
  volume: {
    name: 'Fluffy Russian Volume (6D–10D)',
    map: '9mm · 11mm · 13mm · 12mm · 11mm',
    productSlug: 'premade-volume-fans-short-stem-matte-black',
    productLabel: 'Shop Short Stem Matte Black Fans',
    density: 32,
  },
  anime: {
    name: 'Viral Anime Wispy Spikes',
    map: '10mm Cloud + 13mm Closed Spikes',
    productSlug: 'anime-wispy-spiked-lash-tray',
    productLabel: 'Shop Anime Wispy Collection Tray',
    density: 26,
    spiky: true,
  },
};

export default function DigitalTryOnClient() {
  const [eyeShape, setEyeShape] = useState<EyeShape>('almond');
  const [lashStyle, setLashStyle] = useState<LashStyle>('anime');
  const [curl, setCurl] = useState<CurlChoice>('CC');

  const rec = RECOMMENDATIONS[lashStyle];
  const liftOffset = curl === 'D' ? 28 : curl === 'CC' ? 20 : 12;
  const eyeHeight = eyeShape === 'round' ? 46 : eyeShape === 'monolid' ? 28 : eyeShape === 'hooded' ? 32 : 38;

  const lashes = Array.from({ length: rec.density }, (_, idx) => {
    const t = idx / (rec.density - 1);
    const x = 90 + t * 220;
    const arch = Math.sin(t * Math.PI);
    const yBase = 130 - arch * eyeHeight;
    const isPeak = rec.spiky && idx % 4 === 1;
    const len = (isPeak ? 58 : 34) + arch * 14 + liftOffset * 0.4;
    const angle = (t - 0.5) * 1.1;
    const xTip = x + Math.sin(angle) * len;
    const yTip = yBase - Math.cos(angle) * len;
    return { x, yBase, xTip, yTip, isPeak };
  });

  return (
    <div className="mx-auto max-w-5xl">
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Lightweight Interactive SVG Eye Simulator (zero heavy AR libs) */}
        <div className="border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-6 lg:col-span-7">
          <div className="flex items-center justify-between text-[11px] font-semibold tracking-[0.14em] text-[var(--color-muted)] uppercase">
            <span className="inline-flex items-center gap-1.5">
              <Eye className="h-3.5 w-3.5" />
              Lightweight Style Preview
            </span>
            <span>
              {eyeShape} · {lashStyle} · {curl} curl
            </span>
          </div>

          <div className="mt-4 flex items-center justify-center bg-white py-8">
            <svg viewBox="0 0 400 220" className="w-full max-w-md">
              {/* Upper eyelid contour */}
              <path
                d={`M 75 132 Q 200 ${130 - eyeHeight * 2} 325 132`}
                fill="none"
                stroke="#282828"
                strokeWidth="2.5"
              />
              {/* Lower eyelid contour */}
              <path
                d={`M 82 134 Q 200 ${132 + eyeHeight * 1.35} 318 134`}
                fill="none"
                stroke="#A9A9A9"
                strokeWidth="1.4"
              />
              {/* Iris */}
              <circle cx="200" cy="130" r="24" fill="#4A3222" opacity="0.85" />
              <circle cx="200" cy="130" r="10" fill="#171717" />
              <circle cx="207" cy="123" r="3.5" fill="#FFFFFF" />
              {/* Simulated Lash Fans */}
              {lashes.map((l, i) => (
                <line
                  key={i}
                  x1={l.x}
                  y1={l.yBase}
                  x2={l.xTip}
                  y2={l.yTip}
                  stroke="#171717"
                  strokeWidth={l.isPeak ? 2.4 : lashStyle === 'volume' ? 1.8 : 1.2}
                  strokeLinecap="round"
                />
              ))}
            </svg>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-3 text-xs">
            <span className="font-semibold text-[var(--color-ink)]">{rec.name}</span>
            <span className="font-mono text-[11px] text-[var(--color-muted)]">
              Map: {rec.map}
            </span>
          </div>
        </div>

        {/* Controls */}
        <div className="space-y-6 lg:col-span-5">
          <div>
            <div className="text-[11px] font-semibold tracking-[0.14em] uppercase">
              1. Client Eye Shape
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(['almond', 'hooded', 'round', 'monolid'] as EyeShape[]).map((shape) => (
                <button
                  key={shape}
                  type="button"
                  onClick={() => setEyeShape(shape)}
                  className={`border py-2.5 text-xs font-medium capitalize transition ${
                    eyeShape === shape
                      ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                      : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]'
                  }`}
                >
                  {shape}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold tracking-[0.14em] uppercase">
              2. Target Lash Set Style
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(
                [
                  ['classic', 'Natural Classic'],
                  ['hybrid', 'Soft Hybrid'],
                  ['volume', 'Fluffy Volume'],
                  ['anime', 'Anime Wispy'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLashStyle(id)}
                  className={`border py-2.5 text-xs font-medium transition ${
                    lashStyle === id
                      ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                      : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold tracking-[0.14em] uppercase">
              3. Preferred Curl
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(['C', 'CC', 'D'] as CurlChoice[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurl(c)}
                  className={`border py-2.5 text-xs font-medium transition ${
                    curl === c
                      ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                      : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-ink)]'
                  }`}
                >
                  {c} Curl
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[var(--color-border)] pt-4">
            <a
              href={`/products/${rec.productSlug}`}
              className="flex h-12 w-full items-center justify-center gap-2 bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.14em] text-white uppercase hover:opacity-90"
            >
              <span>{rec.productLabel}</span>
              <ArrowRight className="phm-arrow h-4 w-4" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';

type LookId = 'classic' | 'hybrid' | 'volume' | 'anime';
type LashStrength = 'fine' | 'medium' | 'strong';

interface Recommendation {
  title: string;
  specBadge: string;
  stem: string;
  curl: string;
  diameter: string;
  tip: string;
  href: string;
}

const LOOKS: Array<{ id: LookId; label: string; sub: string }> = [
  { id: 'classic', label: 'Natural Classic', sub: '1:1 Mascara Finish' },
  { id: 'hybrid', label: 'Soft Hybrid', sub: 'Airy Textured Mix' },
  { id: 'volume', label: 'Fluffy Russian', sub: 'Full Dense Fan Line' },
  { id: 'anime', label: 'Anime / Wispy', sub: 'Sharp Manhua Peaks' },
];

const STRENGTHS: Array<{ id: LashStrength; label: string }> = [
  { id: 'fine', label: 'Fine / Delicate Natural Lashes' },
  { id: 'medium', label: 'Medium / Everyday Natural Lashes' },
  { id: 'strong', label: 'Strong / Healthy Natural Lashes' },
];

function getRecommendation(look: LookId, strength: LashStrength): Recommendation {
  if (look === 'classic') {
    return {
      title:
        strength === 'fine'
          ? 'Cashmere Classic Trays · 0.12 Matte Black'
          : 'Flat Split-Tip Matte Lashes · 0.15',
      specBadge: 'WEIGHTLESS 1:1',
      stem: 'Single Fiber / Split-Tip Flat Base',
      curl: strength === 'strong' ? 'C / CC Curl' : 'C Curl (8–12mm)',
      diameter: strength === 'fine' ? '0.10 – 0.12mm' : '0.15mm Flat (Weight of 0.07)',
      tip: 'Flat ellipse fibers grip natural lashes with 40% more surface contact while feeling half the weight.',
      href: strength === 'fine' ? '/collections/classic' : '/collections/flat-lashes',
    };
  }
  if (look === 'hybrid') {
    return {
      title: 'Premade Volume Fans — Short Stem (3D–6D)',
      specBadge: 'MOST BOOKED STUDIO SET',
      stem: 'Short Stem Wide Fan',
      curl: 'C / D Curl Mix (9–13mm)',
      diameter: strength === 'fine' ? '0.05mm (3D–4D)' : '0.07mm (5D–6D)',
      tip: 'Alternate 50% Short Stem fans with 50% Classic spikes for soft gap-filling texture in 60 minutes.',
      href: '/products/premade-volume-fans-short-stem-matte-black',
    };
  }
  if (look === 'anime') {
    return {
      title: 'Anime Wispy Spiked Tray + Long Stem Fans',
      specBadge: 'TRENDING EDITORIAL',
      stem: 'Closed Spikes + Long Stem Base',
      curl: 'C / CC Spikes + C Base',
      diameter: strength === 'fine' ? '0.05mm Spikes' : '0.07mm Closed Spikes',
      tip: 'Place 7–9 tall closed spikes 2–3mm longer than your wispy base layer for crisp manga peaks.',
      href: '/products/anime-wispy-spiked-lash-tray',
    };
  }
  return {
    title:
      strength === 'strong'
        ? 'Premade Volume Fans — Pointy Base (8D–14D)'
        : 'Premade Volume Fans — Long Stem (6D–10D)',
    specBadge: 'HIGH-RETENTION VOLUME',
    stem: strength === 'strong' ? 'Needle-Fine Pointy Base' : 'Elongated Long Stem',
    curl: 'D / DD Curl (9–14mm)',
    diameter: strength === 'fine' ? '0.03mm Mega Light' : '0.05mm Ultra-Matte',
    tip: 'Double heat-bonded bases wrap flush around natural lashes without adding glue bulk or stiffness.',
    href:
      strength === 'strong'
        ? '/products/premade-volume-fans-pointy-base-matte-black'
        : '/products/premade-volume-fans-long-stem-matte-black',
  };
}

export default function LashStudioFinder() {
  const [look, setLook] = useState<LookId>('hybrid');
  const [strength, setStrength] = useState<LashStrength>('medium');
  const rec = getRecommendation(look, strength);

  return (
    <section
      data-testid="lash-studio-finder"
      className="w-full px-4 py-14 sm:px-6 lg:px-10 lg:py-16 xl:px-12"
    >
      <div className="overflow-hidden rounded-3xl border border-[var(--color-border)] bg-gradient-to-br from-white via-[#fffafa] to-[var(--color-canvas-blush)] p-6 shadow-[var(--shadow-md)] sm:p-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          {/* Left: Interactive 2-Step Selector */}
          <div className="space-y-6 lg:col-span-7">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-canvas-blush)] px-3 py-1 text-[10px] font-semibold tracking-[0.16em] text-[var(--color-brand-rose)] uppercase">
                <Sparkles className="h-3 w-3" />
                INTERACTIVE STUDIO FINDER
              </span>
              <h2 className="mt-3 text-2xl font-semibold tracking-[0.06em] text-[var(--color-ink)] uppercase sm:text-3xl">
                MATCH THE PERFECT TRAY IN 5 SECONDS
              </h2>
              <p className="mt-2 max-w-xl text-sm font-light text-[var(--color-muted)]">
                Select your client’s desired lash look and natural lash density to get our studio
                architect’s exact stem, curl, and diameter pairing.
              </p>
            </div>

            <div>
              <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-muted)] uppercase">
                1. Desired Set Style
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {LOOKS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLook(item.id)}
                    className={`rounded-2xl border px-3.5 py-3 text-left transition ${
                      look === item.id
                        ? 'border-[var(--color-brand-rose)] bg-[var(--color-brand-rose)] text-white shadow-md'
                        : 'border-[var(--color-border)] bg-white text-[var(--color-ink)] hover:border-[var(--color-brand-accent)]'
                    }`}
                  >
                    <div className="text-xs font-semibold">{item.label}</div>
                    <div
                      className={`mt-0.5 text-[10px] font-light ${
                        look === item.id ? 'text-white/85' : 'text-[var(--color-muted)]'
                      }`}
                    >
                      {item.sub}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-muted)] uppercase">
                2. Client Natural Lash Strength
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {STRENGTHS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStrength(s.id)}
                    className={`rounded-full border px-4 py-2 text-xs font-medium transition ${
                      strength === s.id
                        ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                        : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-brand-rose)]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Live Curated Prescription Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[var(--color-border)] bg-white p-6 shadow-[var(--shadow-sm)]">
              <span className="inline-block rounded-full bg-[var(--color-canvas-blush)] px-3 py-1 text-[10px] font-semibold tracking-[0.14em] text-[var(--color-brand-rose)] uppercase">
                {rec.specBadge}
              </span>
              <h3 className="mt-3 text-lg font-semibold text-[var(--color-ink)]">{rec.title}</h3>

              <dl className="mt-4 grid grid-cols-1 gap-2.5 rounded-xl bg-[var(--color-surface-alt)] p-4 text-xs sm:grid-cols-3">
                <div>
                  <dt className="text-[10px] font-semibold tracking-[0.12em] text-[var(--color-muted)] uppercase">
                    Stem
                  </dt>
                  <dd className="mt-0.5 font-medium text-[var(--color-ink)]">{rec.stem}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold tracking-[0.12em] text-[var(--color-muted)] uppercase">
                    Curl
                  </dt>
                  <dd className="mt-0.5 font-medium text-[var(--color-ink)]">{rec.curl}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold tracking-[0.12em] text-[var(--color-muted)] uppercase">
                    Diameter
                  </dt>
                  <dd className="mt-0.5 font-medium text-[var(--color-ink)]">{rec.diameter}</dd>
                </div>
              </dl>

              <p className="mt-4 text-xs font-light leading-relaxed text-[var(--color-muted)]">
                <strong className="font-semibold text-[var(--color-ink)]">Pro Studio Tip:</strong>{' '}
                {rec.tip}
              </p>

              <a
                href={rec.href}
                className="focal-btn mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--color-btn-primary-bg)] px-6 text-xs font-semibold tracking-[0.14em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
              >
                <span>Shop Recommended Trays</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

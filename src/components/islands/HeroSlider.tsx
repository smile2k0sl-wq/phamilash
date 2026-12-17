import { useCallback, useEffect, useState } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { Image as ImageIcon } from 'lucide-react';
import {
  DEFAULT_HERO_SLIDES,
  type HeroSlideSetting,
} from '../../lib/site-settings';

interface Props {
  slides?: HeroSlideSetting[];
}

const BG_TONES = [
  'bg-gradient-to-br from-[#22201f] via-[#2c2527] to-[#3c2730]',
  'bg-gradient-to-br from-[#2a1f24] via-[#3a2630] to-[#22201f]',
  'bg-gradient-to-br from-[#242021] via-[#33272c] to-[#22201f]',
];

export default function HeroSlider({ slides = DEFAULT_HERO_SLIDES }: Props) {
  const activeSlides = slides.length > 0 ? slides : DEFAULT_HERO_SLIDES;
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect();
    emblaApi.on('select', onSelect);
    return () => {
      emblaApi.off('select', onSelect);
    };
  }, [emblaApi, onSelect]);

  useEffect(() => {
    if (!emblaApi || paused) return;
    const id = setInterval(() => {
      emblaApi.scrollNext();
    }, 7000);
    return () => clearInterval(id);
  }, [emblaApi, paused]);

  return (
    <section
      aria-label="Featured promotions"
      data-testid="hero-slider"
      className="relative overflow-hidden bg-[#22201f] text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div ref={emblaRef} className="overflow-hidden">
        <div className="flex">
          {activeSlides.map((slide, idx) => (
            <div
              key={slide.id}
              className={`relative flex min-h-[440px] w-full shrink-0 items-center sm:min-h-[500px] lg:min-h-[560px] ${BG_TONES[idx % BG_TONES.length]}`}
            >
              {slide.imageUrl ? (
                <>
                  <img
                    src={slide.imageUrl}
                    alt={slide.title}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/45" />
                </>
              ) : (
                <div className="pointer-events-none absolute top-5 right-6 hidden items-center gap-1.5 border border-white/15 px-3 py-1 text-[10px] tracking-[0.14em] text-white/40 uppercase sm:flex">
                  <ImageIcon className="h-3 w-3" />
                  <span>Hero Banner Slot 0{idx + 1}</span>
                </div>
              )}

              <div
                key={`${slide.id}-${selectedIndex === idx ? 'active' : 'idle'}`}
                className={`relative z-10 mx-auto w-full px-6 py-16 text-center sm:px-10 lg:px-16 ${
                  selectedIndex === idx ? 'animate-focal-fade-up' : ''
                }`}
              >
                <p className="text-[11px] font-semibold tracking-[0.2em] text-white/75 uppercase">
                  {slide.eyebrow}
                </p>
                <h1 className="mx-auto mt-4 max-w-3xl text-3xl font-semibold tracking-[0.08em] text-white uppercase sm:text-4xl lg:text-5xl">
                  {slide.title}
                </h1>
                <p className="mx-auto mt-4 max-w-xl text-sm font-light leading-relaxed text-white/80 sm:text-base">
                  {slide.subtitle}
                </p>
                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                  <a
                    href={slide.ctaHref}
                    className="focal-btn inline-flex h-12 items-center justify-center rounded-full bg-[var(--color-btn-inverse-bg)] px-8 text-xs font-semibold tracking-[0.14em] text-[var(--color-btn-inverse-text)] uppercase shadow-md hover:bg-[var(--color-brand-pastel)]"
                  >
                    {slide.ctaLabel}
                  </a>
                  {slide.secondaryLabel && slide.secondaryHref && (
                    <a
                      href={slide.secondaryHref}
                      className="focal-btn inline-flex h-12 items-center justify-center rounded-full border border-white/75 bg-white/10 px-8 text-xs font-semibold tracking-[0.14em] text-white uppercase backdrop-blur-xs hover:bg-white hover:text-[#22201f]"
                    >
                      {slide.secondaryLabel}
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="absolute right-0 bottom-5 left-0 flex justify-center gap-2.5">
        {activeSlides.map((slide, idx) => (
          <button
            key={slide.id}
            type="button"
            aria-label={`Go to slide ${idx + 1}`}
            onClick={() => emblaApi?.scrollTo(idx)}
            className={`h-1.5 transition-all duration-300 ${
              idx === selectedIndex
                ? 'w-12 bg-[var(--color-brand-accent)]'
                : 'w-6 bg-white/35 hover:bg-white/65'
            }`}
          />
        ))}
      </div>
    </section>
  );
}

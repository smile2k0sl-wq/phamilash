import { useCallback, useEffect, useRef, useState, type WheelEvent } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Product } from '../../lib/types';
import SmartProductCard from '../storefront/SmartProductCard';

export interface CategoryShowcaseTab {
  id: string;
  label: string;
  eyebrow: string;
  description: string;
  href: string;
  ctaLabel: string;
  products: Product[];
}

interface Props {
  tabs: CategoryShowcaseTab[];
  siblingCounts: Record<string, number>;
}

export default function HomeCategoryShowcase({ tabs, siblingCounts }: Props) {
  const validTabs = tabs.filter((t) => t.products.length > 0);
  const [activeId, setActiveId] = useState(validTabs[0]?.id ?? '');
  const activeTab = validTabs.find((t) => t.id === activeId) ?? validTabs[0];

  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: (activeTab?.products.length ?? 0) > 4,
    align: 'start',
    slidesToScroll: 1,
    skipSnaps: true,
  });

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [snapCount, setSnapCount] = useState(0);

  useEffect(() => {
    if (!emblaApi) return;
    const sync = () => {
      setSelectedIndex(emblaApi.selectedScrollSnap());
      setSnapCount(emblaApi.scrollSnapList().length);
    };
    sync();
    emblaApi.on('select', sync);
    emblaApi.on('reInit', sync);
    return () => {
      emblaApi.off('select', sync);
      emblaApi.off('reInit', sync);
    };
  }, [emblaApi]);

  useEffect(() => {
    emblaApi?.scrollTo(0, true);
    setSelectedIndex(0);
  }, [activeId, emblaApi]);

  const wheelLockRef = useRef<number>(0);
  const handleWheel = useCallback(
    (e: WheelEvent<HTMLDivElement>) => {
      if (!emblaApi) return;
      const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
      if (Math.abs(dx) < 18) return;
      const now = Date.now();
      if (now - wheelLockRef.current < 240) return;
      wheelLockRef.current = now;
      if (dx > 0) emblaApi.scrollNext();
      else emblaApi.scrollPrev();
    },
    [emblaApi],
  );

  if (!activeTab) return null;

  return (
    <section
      data-testid="home-category-showcase"
      className="border-t border-[var(--color-border)] bg-[var(--color-surface-alt)] py-8 sm:py-12 lg:py-18"
    >
      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12">
        <div className="relative flex flex-col items-center text-center">
          <p className="text-[11px] font-semibold tracking-[0.18em] text-[var(--color-brand-rose)] uppercase">
            {activeTab.eyebrow}
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[0.08em] text-[var(--color-ink)] uppercase sm:text-3xl">
            SHOP ESSENTIAL STUDIO LINES
          </h2>
          <p className="mt-2.5 max-w-2xl text-sm font-light leading-relaxed text-[var(--color-muted)]">
            {activeTab.description}
          </p>

          {/* Category Pill Tabs (Scrollable on Mobile, Centered on Desktop) */}
          <div className="no-scrollbar mt-6 flex max-w-full items-center gap-2 overflow-x-auto pb-1">
            {validTabs.map((tab) => {
              const isCurrent = tab.id === activeTab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveId(tab.id)}
                  className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold tracking-[0.08em] whitespace-nowrap uppercase transition ${
                    isCurrent
                      ? 'border-[var(--color-brand-rose)] bg-[var(--color-brand-rose)] text-white shadow-sm'
                      : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-brand-rose)] hover:text-[var(--color-brand-rose)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Desktop Circular Controls */}
          <div className="mt-4 hidden items-center gap-2.5 lg:absolute lg:right-0 lg:bottom-0 lg:mt-0 lg:flex">
            <button
              type="button"
              onClick={() => emblaApi?.scrollPrev()}
              aria-label="Scroll category products left"
              className="focal-btn flex h-10 w-10 items-center justify-center rounded-full border border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] shadow-[var(--shadow-sm)] hover:border-[var(--color-brand-rose)] hover:bg-[var(--color-brand-rose)] hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => emblaApi?.scrollNext()}
              aria-label="Scroll category products right"
              className="focal-btn flex h-10 w-10 items-center justify-center rounded-full border border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] shadow-[var(--shadow-sm)] hover:border-[var(--color-brand-rose)] hover:bg-[var(--color-brand-rose)] hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Drag/Swipeable Product Shelf */}
        <div
          className="relative mt-6"
          tabIndex={0}
          onWheel={handleWheel}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') emblaApi?.scrollPrev();
            if (e.key === 'ArrowRight') emblaApi?.scrollNext();
          }}
        >
          <div
            ref={emblaRef}
            className="-mx-2 cursor-grab overflow-hidden px-2 py-4 select-none active:cursor-grabbing"
          >
            <div className="flex">
              {activeTab.products.map((product) => (
                <div
                  key={product.id}
                  className="min-w-0 shrink-0 basis-1/2 px-2 md:basis-1/3 lg:basis-1/4 2xl:basis-1/5 min-[1920px]:basis-1/6"
                >
                  <SmartProductCard
                    product={product}
                    siblingCount={
                      product.siblingGroupId
                        ? siblingCounts[product.siblingGroupId]
                        : undefined
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Mobile Unified Navigation Bar (←  ▬ • • •  →) */}
        {snapCount > 1 && (
          <div className="mt-2 flex items-center justify-between px-1 lg:hidden">
            <button
              type="button"
              onClick={() => emblaApi?.scrollPrev()}
              aria-label="Previous category slide"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-ink)] transition hover:bg-white hover:text-[var(--color-brand-rose)]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2">
              {Array.from({ length: Math.min(snapCount, 8) }).map((_, idx) => {
                const active = selectedIndex % Math.min(snapCount, 8) === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Go to slide ${idx + 1}`}
                    onClick={() => emblaApi?.scrollTo(idx)}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      active
                        ? 'w-6 bg-[var(--color-ink)]'
                        : 'w-1.5 bg-[var(--color-border-strong)] hover:bg-[var(--color-brand-rose)]'
                    }`}
                  />
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => emblaApi?.scrollNext()}
              aria-label="Next category slide"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-ink)] transition hover:bg-white hover:text-[var(--color-brand-rose)]"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="mt-6 text-center">
          <a
            href={activeTab.href}
            className="focal-btn inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[var(--color-ink)] bg-white px-7 text-xs font-semibold tracking-[0.14em] text-[var(--color-ink)] uppercase hover:border-[var(--color-brand-rose)] hover:bg-[var(--color-brand-rose)] hover:text-white"
          >
            <span>{activeTab.ctaLabel}</span>
            <ArrowRight className="phm-arrow h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </section>
  );
}

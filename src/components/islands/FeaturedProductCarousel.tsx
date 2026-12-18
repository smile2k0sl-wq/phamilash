import { useCallback, useEffect, useRef, useState, type WheelEvent } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Product } from '../../lib/types';
import SmartProductCard from '../storefront/SmartProductCard';

interface Props {
  products: Product[];
  siblingCounts: Record<string, number>;
}

export default function FeaturedProductCarousel({
  products,
  siblingCounts,
}: Props) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: true,
    align: 'start',
    slidesToScroll: 1,
    dragFree: false,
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

  const wheelLockRef = useRef<number>(0);

  // Enable horizontal trackpad / Shift+Wheel swipe on Desktop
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

  return (
    <section
      data-testid="featured-product-carousel"
      className="w-full px-4 py-8 sm:px-6 sm:py-12 lg:px-10 lg:py-18 xl:px-12"
    >
      <div className="relative flex flex-col items-center text-center">
        <p className="text-[11px] font-semibold tracking-[0.18em] text-[var(--color-brand-rose)] uppercase">
          STUDIO FAVORITES
        </p>
        <h2 className="mt-2 text-2xl font-semibold tracking-[0.08em] text-[var(--color-ink)] uppercase sm:text-3xl">
          TOP SELLING LASH SUPPLIES
        </h2>
        <p className="mt-3 max-w-2xl text-sm font-light leading-relaxed text-[var(--color-muted)]">
          Trusted by lash artists worldwide — heat-bonded premade volume fans, cashmere classic
          trays, and hand-tested precision tweezers built for effortless retention.
        </p>

        {/* Desktop Circular Prev/Next Controls (Hidden on Mobile — Swipe + Pill Dots used instead) */}
        <div className="hidden items-center gap-2.5 lg:absolute lg:right-0 lg:bottom-0 lg:flex">
          <span className="hidden text-[11px] font-light text-[var(--color-muted)] xl:inline">
            Drag or click
          </span>
          <button
            type="button"
            onClick={() => emblaApi?.scrollPrev()}
            aria-label="Scroll featured products left"
            className="focal-btn flex h-10 w-10 items-center justify-center rounded-full border border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] shadow-[var(--shadow-sm)] hover:border-[var(--color-brand-rose)] hover:bg-[var(--color-brand-rose)] hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => emblaApi?.scrollNext()}
            aria-label="Scroll featured products right"
            className="focal-btn flex h-10 w-10 items-center justify-center rounded-full border border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] shadow-[var(--shadow-sm)] hover:border-[var(--color-brand-rose)] hover:bg-[var(--color-brand-rose)] hover:text-white"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        className="relative mt-6"
        tabIndex={0}
        onWheel={handleWheel}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') emblaApi?.scrollPrev();
          if (e.key === 'ArrowRight') emblaApi?.scrollNext();
        }}
        aria-label="Featured products carousel (drag, swipe, or use arrow keys)"
      >
        <div
          ref={emblaRef}
          className="-mx-2 cursor-grab overflow-hidden px-2 py-4 select-none active:cursor-grabbing"
        >
          <div className="flex">
            {products.map((product) => (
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
            aria-label="Previous slide"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-ink)] transition hover:bg-[var(--color-surface-alt)] hover:text-[var(--color-brand-rose)]"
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
            aria-label="Next slide"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-ink)] transition hover:bg-[var(--color-surface-alt)] hover:text-[var(--color-brand-rose)]"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="mt-6 text-center sm:mt-8">
        <a
          href="/collections/all"
          className="focal-btn inline-flex h-12 items-center justify-center rounded-full bg-[var(--color-btn-primary-bg)] px-9 text-xs font-semibold tracking-[0.14em] text-white uppercase shadow-[var(--shadow-sm)] hover:bg-[var(--color-brand-rose-hover)]"
        >
          View All Products
        </a>
      </div>
    </section>
  );
}

import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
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
  });

  return (
    <section
      data-testid="featured-product-carousel"
      className="w-full px-4 py-12 sm:px-6 lg:px-10 lg:py-20 xl:px-12"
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

        {/* Balanced Circular Prev/Next Controls (Top-Right on Desktop, Centered Row on Mobile) */}
        <div className="mt-5 flex items-center gap-2.5 lg:absolute lg:right-0 lg:bottom-0 lg:mt-0">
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

      <div className="relative mt-6">
        <div ref={emblaRef} className="-mx-2 overflow-hidden px-2 py-4">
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

      <div className="mt-8 text-center">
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

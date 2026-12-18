import { useCallback, useEffect, useState } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { ArrowLeft, ArrowRight, Headphones, Lock, Mail, Truck } from 'lucide-react';
import type { ShippingZoneConfig, ShippingZoneId } from '../../lib/types';
import {
  formatMoneyFromUsdCents,
  getShippingZoneForCountry,
} from '../../lib/utils/currency';
import { useStorefront } from '../../lib/store/storefront-store';

interface Props {
  shippingZones?: Record<ShippingZoneId, ShippingZoneConfig>;
}

export default function TrustBar({ shippingZones }: Props) {
  const { market } = useStorefront();
  const defaultZone = getShippingZoneForCountry(market.iso2);
  const zone = shippingZones?.[defaultZone.id] ?? defaultZone;
  const thresholdLabel = formatMoneyFromUsdCents(
    zone.freeShippingThresholdUsdCents,
    market.currencyCode,
  );

  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: true,
    align: 'center',
    dragFree: false,
  });
  const [selectedIndex, setSelectedIndex] = useState(0);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect();
    emblaApi.on('select', onSelect);
    emblaApi.on('reInit', onSelect);
    return () => {
      emblaApi.off('select', onSelect);
      emblaApi.off('reInit', onSelect);
    };
  }, [emblaApi, onSelect]);

  const items = [
    {
      icon: Truck,
      title: 'FREE SHIPPING',
      body: `Free standard shipping to ${zone.name} on orders ${thresholdLabel}+. Worldwide express dispatch available.`,
    },
    {
      icon: Headphones,
      title: 'CUSTOMER SERVICE',
      body: 'Available Monday to Saturday to help with curl charts, salon restocks, and custom lash mapping questions.',
    },
    {
      icon: Lock,
      title: 'SECURE PAYMENT',
      body: 'Encrypted hosted checkout settled securely in USD — Phami Lash never stores raw credit or debit card details.',
    },
    {
      icon: Mail,
      title: 'CONTACT US',
      body: 'Need wholesale quotes or order support? Start a guided inquiry anytime via our Contact page.',
      href: '/pages/questions',
    },
  ];

  const renderCard = (item: (typeof items)[number]) => {
    const Icon = item.icon;
    return (
      <div className="text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center text-[var(--color-ink)]">
          <Icon className="h-6 w-6 stroke-[1.5]" />
        </div>
        <h3 className="mt-3 text-xs font-semibold tracking-[0.16em] text-[var(--color-ink)] uppercase">
          {item.title}
        </h3>
        <p className="mx-auto mt-2 max-w-xs text-xs font-light leading-relaxed text-[var(--color-muted)]">
          {item.body}
        </p>
        {item.href && (
          <a
            href={item.href}
            className="mt-2 inline-block text-xs font-medium text-[var(--color-ink)] underline hover:opacity-70"
          >
            Get Started
          </a>
        )}
      </div>
    );
  };

  return (
    <section
      data-testid="trust-bar"
      className="border-t border-[var(--color-border)] bg-[var(--color-canvas-blush)] py-9 sm:py-14"
    >
      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12">
        {/* Mobile Compact Swipe Carousel (<sm) with approved ← ▬ • • • → bar */}
        <div className="sm:hidden">
          <div ref={emblaRef} className="overflow-hidden">
            <div className="flex">
              {items.map((item) => (
                <div key={item.title} className="min-w-0 flex-[0_0_100%] px-3 py-2">
                  {renderCard(item)}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between px-2">
            <button
              type="button"
              onClick={() => emblaApi?.scrollPrev()}
              aria-label="Previous trust highlight"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-ink)] transition hover:bg-white/70 hover:text-[var(--color-brand-rose)]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2">
              {items.map((item, idx) => {
                const active = selectedIndex === idx;
                return (
                  <button
                    key={item.title}
                    type="button"
                    aria-label={`Go to ${item.title}`}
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
              aria-label="Next trust highlight"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-ink)] transition hover:bg-white/70 hover:text-[var(--color-brand-rose)]"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tablet & Desktop Balanced Grid (sm+) */}
        <div className="hidden gap-8 sm:grid sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => (
            <div key={item.title}>{renderCard(item)}</div>
          ))}
        </div>
      </div>
    </section>
  );
}

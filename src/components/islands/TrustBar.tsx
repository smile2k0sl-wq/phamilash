import { Headphones, Lock, Mail, Truck } from 'lucide-react';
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

  const items = [
    {
      icon: Truck,
      title: 'FREE SHIPPING',
      body: `Free standard shipping to ${zone.name} on orders ${thresholdLabel}+. Worldwide express dispatch available.`,
    },
    {
      icon: Headphones,
      title: 'CUSTOMER SERVICE',
      body: 'Available Monday to Friday to help with curl charts, salon restocks, and custom lash mapping questions.',
    },
    {
      icon: Lock,
      title: 'SECURE PAYMENT',
      body: 'Encrypted checkout settled securely in USD via PayPal, major credit cards, and 0% APR installments.',
    },
    {
      icon: Mail,
      title: 'CONTACT US',
      body: 'Need wholesale quotes or order support? Start a guided inquiry anytime via our Contact page.',
      href: '/pages/questions',
    },
  ];

  return (
    <section
      data-testid="trust-bar"
      className="border-t border-[var(--color-border)] bg-[var(--color-canvas-blush)] py-14"
    >
      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="text-center">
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
          })}
        </div>
      </div>
    </section>
  );
}

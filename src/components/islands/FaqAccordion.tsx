import * as Accordion from '@radix-ui/react-accordion';
import { ChevronDown } from 'lucide-react';

const FAQ_GROUPS = [
  {
    group: 'Shipping & Global Delivery',
    items: [
      {
        q: 'Which countries do you ship to?',
        a: 'We ship worldwide to 200+ destinations including the United States, Canada, Australia, New Zealand, United Kingdom, European Union, and Asia via tracked air and DHL/FedEx express.',
      },
      {
        q: 'How do regional Free Shipping thresholds work?',
        a: 'Select your destination country in the Header or Footer selector to view your region’s Free Shipping threshold ($150 USD for North America, $165 USD for Australia/NZ, $175 USD for UK/Europe, $200 USD Rest of World). Your Cart Drawer progress bar updates automatically.',
      },
    ],
  },
  {
    group: 'Pricing, Currency & USD Checkout',
    items: [
      {
        q: 'Why can I browse in CAD, AUD, EUR, GBP, or VND, but checkout is in USD?',
        a: 'All prices are anchored to a single transparent USD price table. Switching countries converts display prices for your convenience, while final payment is processed securely in USD to prevent hidden double-conversion markups.',
      },
      {
        q: 'Do you offer tiered salon discounts automatically?',
        a: 'Yes! Mix and match any items across your cart to unlock Buy 3+ Save 5%, Buy 6+ Save 10%, and Salon Pack 12+ Save 15% automatically before promo codes.',
      },
    ],
  },
  {
    group: 'Premade Volume Fans & Product Care',
    items: [
      {
        q: 'Are your premade volume fans heat-bonded or glue-bonded?',
        a: 'All Phami Lash premade fans are 100% double heat-bonded with zero added adhesive at the base, ensuring ultra-thin, weightless wraps and consistent curl longevity.',
      },
      {
        q: 'What is the difference between Short Stem, Long Stem, and Pointy Base?',
        a: 'Short Stem opens wide for maximum fluff, Long Stem offers an eyeliner effect with extra natural-lash contact area, and Pointy Base tapers seamlessly like a handmade Russian fan.',
      },
    ],
  },
];

export default function FaqAccordion() {
  return (
    <div className="mx-auto max-w-3xl space-y-10">
      {FAQ_GROUPS.map((section) => (
        <div key={section.group}>
          <h2 className="border-b border-[var(--color-ink)] pb-2 text-xs font-semibold tracking-[0.16em] uppercase">
            {section.group}
          </h2>
          <Accordion.Root
            type="multiple"
            className="divide-y divide-[var(--color-border)] border-b border-[var(--color-border)]"
          >
            {section.items.map((item) => (
              <Accordion.Item key={item.q} value={item.q}>
                <Accordion.Header>
                  <Accordion.Trigger className="flex w-full items-center justify-between py-4 text-left text-sm font-medium text-[var(--color-ink)] hover:opacity-75">
                    <span>{item.q}</span>
                    <ChevronDown className="ml-4 h-4 w-4 shrink-0" />
                  </Accordion.Trigger>
                </Accordion.Header>
                <Accordion.Content className="pb-4 text-sm font-light leading-relaxed text-[var(--color-muted)]">
                  {item.a}
                </Accordion.Content>
              </Accordion.Item>
            ))}
          </Accordion.Root>
        </div>
      ))}
    </div>
  );
}

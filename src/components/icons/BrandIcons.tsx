export function FacebookIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.6c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.4H7.5v3.2h2.7V22h3.3z" />
    </svg>
  );
}

export function InstagramIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" className={className}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function PinterestIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12.2 2C6.8 2 4 5.8 4 9.5c0 2.1.8 4 2.5 4.7.3.1.5 0 .6-.3l.3-1.2c.1-.3 0-.4-.2-.6-.5-.6-.8-1.4-.8-2.4 0-3 2.3-5.7 5.9-5.7 3.2 0 5 2 5 4.6 0 3.5-1.5 6.4-3.8 6.4-1.3 0-2.2-1-1.9-2.3.4-1.5 1.1-3.1 1.1-4.2 0-1-.5-1.8-1.6-1.8-1.3 0-2.3 1.3-2.3 3 0 1.1.4 1.9.4 1.9l-1.5 6.3c-.4 1.9-.1 4.2 0 4.4 0 .1.2.2.3.1.1-.2 1.7-2.1 2.2-4l.8-3.1c.4.8 1.6 1.5 2.9 1.5 3.8 0 6.4-3.5 6.4-8.1C20.3 5.2 17 2 12.2 2z" />
    </svg>
  );
}

export function YouTubeIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5a2.7 2.7 0 0 0-1.9 1.9C2 8.9 2 12 2 12s0 3.1.4 4.8a2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9c.4-1.7.4-4.8.4-4.8s0-3.1-.4-4.8zM10 15.2V8.8l5.3 3.2-5.3 3.2z" />
    </svg>
  );
}

export function TikTokIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M19.6 7.5a4.8 4.8 0 0 1-3.4-1.4 4.7 4.7 0 0 1-1.3-3.1h-3v12.4a2.7 2.7 0 1 1-2.7-2.7c.3 0 .6 0 .8.1V9.7a5.8 5.8 0 1 0 5 5.7V9.2a7.7 7.7 0 0 0 4.6 1.5V7.5z" />
    </svg>
  );
}

const OFFICIAL_PAYMENT_BADGES = [
  { id: 'visa', label: 'Visa', src: '/icons/payments/visa.svg' },
  { id: 'master', label: 'Mastercard', src: '/icons/payments/master.svg' },
  { id: 'american_express', label: 'American Express', src: '/icons/payments/american_express.svg' },
  { id: 'discover', label: 'Discover', src: '/icons/payments/discover.svg' },
  { id: 'paypal', label: 'PayPal', src: '/icons/payments/paypal.svg' },
  { id: 'apple_pay', label: 'Apple Pay', src: '/icons/payments/apple_pay.svg' },
  { id: 'google_pay', label: 'Google Pay', src: '/icons/payments/google_pay.svg' },
  { id: 'shopify_pay', label: 'Shop Pay', src: '/icons/payments/shopify_pay.svg' },
  { id: 'sezzle', label: 'Sezzle', src: '/icons/payments/sezzle.svg' },
] as const;

export function PaymentBadgesStrip() {
  return (
    <div
      className="flex flex-wrap items-center gap-2"
      aria-label="Accepted official payment methods"
    >
      {OFFICIAL_PAYMENT_BADGES.map((badge) => (
        <img
          key={badge.id}
          src={badge.src}
          alt={badge.label}
          title={badge.label}
          width={42}
          height={26}
          loading="lazy"
          className="h-[26px] w-[42px] rounded-[5px] bg-white/95 object-contain shadow-sm ring-1 ring-white/15 transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
        />
      ))}
    </div>
  );
}

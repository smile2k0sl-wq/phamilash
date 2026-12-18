import { useState } from 'react';
import { Check, Link2, Mail, Share2 } from 'lucide-react';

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

export function XTwitterIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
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

export function SocialShareBar({
  url,
  title,
}: {
  url: string;
  title: string;
}) {
  const [copied, setCopied] = useState(false);
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const btnCls =
    'focal-btn inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] transition hover:border-[var(--color-brand-rose)] hover:bg-[var(--color-brand-rose)] hover:text-white';

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-[var(--color-muted)] uppercase">
        <Share2 className="h-3.5 w-3.5" />
        Share
      </span>
      <a
        href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Share on Facebook"
        title="Share on Facebook"
        className={btnCls}
      >
        <FacebookIcon className="h-3.5 w-3.5" />
      </a>
      <a
        href={`https://pinterest.com/pin/create/button/?url=${encodedUrl}&description=${encodedTitle}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Share on Pinterest"
        title="Share on Pinterest"
        className={btnCls}
      >
        <PinterestIcon className="h-3.5 w-3.5" />
      </a>
      <a
        href={`https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Share on X"
        title="Share on X"
        className={btnCls}
      >
        <XTwitterIcon className="h-3.5 w-3.5" />
      </a>
      <a
        href={`mailto:?subject=${encodedTitle}&body=${encodedUrl}`}
        aria-label="Share via Email"
        title="Share via Email"
        className={btnCls}
      >
        <Mail className="h-3.5 w-3.5" />
      </a>
      <button
        type="button"
        onClick={handleCopy}
        aria-label="Copy link"
        title={copied ? 'Link copied!' : 'Copy link'}
        className={`focal-btn inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition ${
          copied
            ? 'border-[var(--color-success)] bg-[var(--color-success)] text-white'
            : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-brand-rose)] hover:text-[var(--color-brand-rose)]'
        }`}
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
        <span>{copied ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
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
        <span
          key={badge.id}
          title={badge.label}
          className="inline-flex h-[26px] w-[42px] overflow-hidden rounded-[5px] shadow-xs ring-1 ring-white/15 transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
        >
          <img
            src={badge.src}
            alt={badge.label}
            width={42}
            height={26}
            loading="lazy"
            className="h-full w-full scale-[1.04] object-cover"
          />
        </span>
      ))}
    </div>
  );
}

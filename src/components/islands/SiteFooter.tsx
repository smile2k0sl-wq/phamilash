import { useState, type SyntheticEvent } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { LEGAL_ENTITY } from '../../lib/data/legal';
import {
  FacebookIcon,
  InstagramIcon,
  PaymentBadgesStrip,
  PinterestIcon,
  TikTokIcon,
  YouTubeIcon,
} from '../icons/BrandIcons';
import CurrencySwitcher from './CurrencySwitcher';

const COMPANY_LINKS = [
  { label: 'About Us', href: '/pages/about' },
  { label: 'FAQ', href: '/pages/faq' },
  { label: 'Blog & Lash Guides', href: '/blogs/news' },
  { label: 'Contact Us', href: '/pages/questions' },
  { label: 'Eyelash Extension Supplies', href: '/collections/all' },
  { label: 'Wholesale / Salon Program', href: '/pages/wholesale' },
];

const HELP_LINKS = [
  { label: 'Track Order', href: '/pages/track-order' },
  { label: 'Lash Mapping Guide', href: '/pages/lash-mapping-guide' },
  { label: 'Shipping Policy', href: '/pages/shipping-policy' },
  { label: 'Return & Refund Policy', href: '/pages/refund-policy' },
  { label: 'Privacy Policy', href: '/pages/privacy-policy' },
  { label: 'Terms of Service', href: '/pages/terms-and-conditions' },
];

const SOCIAL_LINKS = [
  { name: 'Facebook', href: '#facebook', external: false, Icon: FacebookIcon },
  { name: 'TikTok', href: '#tiktok', external: false, Icon: TikTokIcon },
  { name: 'Instagram', href: '#instagram', external: false, Icon: InstagramIcon },
  { name: 'Pinterest', href: '#pinterest', external: false, Icon: PinterestIcon },
  { name: 'YouTube', href: '#youtube', external: false, Icon: YouTubeIcon },
];

export default function SiteFooter() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus('submitting');
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), source: 'footer' }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (res.ok && data.ok) {
        setStatus('success');
        setMessage(data.message ?? 'Subscribed!');
        setEmail('');
      } else {
        setStatus('error');
        setMessage(data.error ?? 'Please enter a valid email.');
      }
    } catch {
      setStatus('error');
      setMessage('Network error. Please try again.');
    }
  };

  return (
    <footer className="relative bg-[var(--color-chrome-bg)] text-[var(--color-chrome-text)]">
      {/* Organic Soft Wave Transition (extended bottom overlap prevents 1px mobile subpixel seam) */}
      <div
        aria-hidden="true"
        className="-mb-[2px] w-full overflow-hidden bg-[var(--color-bg)] leading-none"
      >
        <svg
          viewBox="0 0 1440 58"
          preserveAspectRatio="none"
          className="block h-8 w-full sm:h-11 lg:h-14"
        >
          <path
            d="M0,24 C280,58 520,0 780,26 C1040,52 1260,12 1440,30 L1440,60 L0,60 Z"
            fill="var(--color-brand-rose)"
            fillOpacity="0.14"
          />
          <path
            d="M0,34 C320,4 620,56 960,24 C1180,4 1340,22 1440,32 L1440,60 L0,60 Z"
            fill="var(--color-chrome-bg)"
          />
        </svg>
      </div>

      <div className="w-full px-4 pt-10 pb-14 sm:px-6 lg:px-10 xl:px-12">
        {/* Official Brand Logo Header Row in Footer */}
        <div className="mb-10 flex flex-col gap-3 border-b border-white/10 pb-8 sm:flex-row sm:items-center sm:justify-between">
          <a href="/" className="inline-flex w-fit items-center gap-3">
            <img
              src="/brand/phami-lash-refined-blush-registered.svg"
              alt="Phami Lash"
              className="h-10 w-auto object-contain sm:h-11"
            />
          </a>
          <p className="max-w-md text-xs font-light leading-relaxed text-white/65 sm:text-right">
            Precision Korean PBT eyelash extensions &amp; studio supplies — crafted in Vietnam for
            lash artists worldwide.
          </p>
        </div>

        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
          {/* Column 1: COMPANY */}
          <div>
            <h3 className="text-xs font-semibold tracking-[0.16em] text-white uppercase">
              COMPANY
            </h3>
            <ul className="mt-5 space-y-2.5">
              {COMPANY_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="focal-link inline-block text-sm font-light text-white/75 transition hover:text-white"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 2: HELP */}
          <div>
            <h3 className="text-xs font-semibold tracking-[0.16em] text-white uppercase">
              HELP &amp; POLICIES
            </h3>
            <ul className="mt-5 space-y-2.5">
              {HELP_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="focal-link inline-block text-sm font-light text-white/75 transition hover:text-white"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: LEGAL ENTITY & CONTACT (Mandatory MOIT & Underwriting Disclosure on ALL viewports) */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <h3 className="text-xs font-semibold tracking-[0.16em] text-[var(--color-brand-pastel)] uppercase">
              COMPANY INFORMATION
            </h3>
            <div className="mt-4 space-y-2 text-xs font-light leading-relaxed text-white/75">
              <p className="font-medium text-white">{LEGAL_ENTITY.legalNameEn}</p>
              <p>
                Tax ID: {LEGAL_ENTITY.taxId} · Business Reg. No.: {LEGAL_ENTITY.registrationNumber}
              </p>
              <p>
                Issued {LEGAL_ENTITY.issueDate} by {LEGAL_ENTITY.issuingAuthority}
              </p>
              <p>{LEGAL_ENTITY.addressEn}</p>
              <p>
                Hotline / WhatsApp:{' '}
                <a href={`tel:${LEGAL_ENTITY.hotlineTel}`} className="text-white hover:underline">
                  {LEGAL_ENTITY.hotlineInternational}
                </a>
              </p>
              <p>
                Email:{' '}
                <a
                  href={`mailto:${LEGAL_ENTITY.supportEmail}`}
                  className="text-white hover:underline"
                >
                  {LEGAL_ENTITY.supportEmail}
                </a>
              </p>
            </div>
          </div>

          {/* Column 4: NEWSLETTER (Soft Pill Input) */}
          <div>
            <h3 className="text-xs font-semibold tracking-[0.16em] text-white uppercase">
              NEWSLETTER
            </h3>
            <p className="mt-5 text-sm font-light leading-relaxed text-white/75">
              Subscribe for studio restock drops, salon tiered offers, and free lash mapping
              blueprints.
            </p>
            <form onSubmit={handleSubmit} className="mt-4">
              <div className="flex items-center rounded-full border border-white/20 bg-white/[0.05] p-1 pl-4 transition focus-within:border-[var(--color-brand-accent)]">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your e-mail"
                  aria-label="Newsletter email address"
                  className="h-10 w-full bg-transparent text-sm font-light text-white placeholder:text-white/50 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={status === 'submitting'}
                  aria-label="Subscribe to newsletter"
                  className="focal-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-rose)] text-white hover:bg-[var(--color-brand-rose-hover)]"
                >
                  <ArrowRight className="phm-arrow h-4 w-4" />
                </button>
              </div>
              {status === 'success' && (
                <p className="mt-2.5 flex items-start gap-1.5 text-xs text-emerald-300">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{message}</span>
                </p>
              )}
              {status === 'error' && (
                <p className="mt-2 text-xs text-red-300">{message}</p>
              )}
            </form>
          </div>

          {/* Column 5: FOLLOW US (Soft Circular Social Icons) */}
          <div>
            <h3 className="text-xs font-semibold tracking-[0.16em] text-white uppercase">
              FOLLOW US
            </h3>
            <p className="mt-5 text-sm font-light leading-relaxed text-white/75">
              Daily lash mapping blueprints, retention tips, and studio highlights.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              {SOCIAL_LINKS.map(({ name, href, external, Icon }) => (
                <a
                  key={name}
                  href={href}
                  target={external ? '_blank' : undefined}
                  rel={external ? 'noreferrer' : undefined}
                  aria-label={name}
                  title={external ? name : `${name} (Coming soon)`}
                  className="focal-btn flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-white/85 hover:border-[var(--color-brand-rose)] hover:bg-[var(--color-brand-rose)] hover:text-white"
                >
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Legal, Currency Switcher & Official Payment SVG Icons Row */}
        <div className="mt-12 flex flex-col gap-6 border-t border-[var(--color-chrome-border)] pt-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <CurrencySwitcher placement="footer" />
            <div className="text-xs font-light text-white/75">
              © 2026 Phami Lash | All Rights Reserved
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-light text-white/65">We accept</span>
            <PaymentBadgesStrip />
          </div>
        </div>
      </div>
    </footer>
  );
}

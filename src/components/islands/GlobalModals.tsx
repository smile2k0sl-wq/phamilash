import { useEffect, useState, type SyntheticEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Mascot } from 'page-mascot';
import {
  Bell,
  CheckCircle2,
  Gift,
  MapPin,
  MessageCircle,
  Sparkles,
  X,
} from 'lucide-react';
import { OfficialPaymentIcon, WhatsAppIcon, ZaloIcon } from '../icons/BrandIcons';
import type { FeatureFlags } from '../../lib/feature-flags';
import { LEGAL_ENTITY } from '../../lib/data/legal';
import { storefrontStore, useStorefront } from '../../lib/store/storefront-store';

interface Props {
  flags: FeatureFlags;
}

const WELCOME_STORAGE_KEY = 'phamilash_welcome_dismissed_v1';

export default function GlobalModals({ flags }: Props) {
  const { notifyMeTarget, isBnplOpen, pickupTarget } = useStorefront();

  // Notify Me state
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifyMsg, setNotifyMsg] = useState<string | null>(null);
  const [notifyErr, setNotifyErr] = useState<string | null>(null);

  // Welcome Popup state
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [welcomeEmail, setWelcomeEmail] = useState('');
  const [welcomeSuccess, setWelcomeSuccess] = useState<string | null>(null);

  // Floating widgets state
  const [loyaltyOpen, setLoyaltyOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  // Shift+? opens Keyboard Shortcuts Cheatsheet
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!notifyMeTarget) {
      setNotifyEmail('');
      setNotifyMsg(null);
      setNotifyErr(null);
    }
  }, [notifyMeTarget]);

  useEffect(() => {
    if (!flags.enableWelcomePopup || typeof window === 'undefined') return;
    try {
      if (window.localStorage.getItem(WELCOME_STORAGE_KEY)) return;
    } catch {
      return;
    }
    const timer = setTimeout(() => {
      setWelcomeOpen(true);
    }, 6500);
    return () => clearTimeout(timer);
  }, [flags.enableWelcomePopup]);

  const dismissWelcome = () => {
    setWelcomeOpen(false);
    try {
      window.localStorage.setItem(WELCOME_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
  };

  const handleNotifySubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!notifyMeTarget) return;
    setNotifyErr(null);
    const res = await fetch('/api/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: notifyEmail.trim(),
        variantId: notifyMeTarget.variantId,
        sku: notifyMeTarget.sku,
      }),
    });
    const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
    if (res.ok && data.ok) {
      setNotifyMsg(data.message ?? 'Subscribed to restock alert.');
    } else {
      setNotifyErr(data.error ?? 'Unable to subscribe.');
    }
  };

  const handleWelcomeSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const res = await fetch('/api/newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: welcomeEmail.trim(), source: 'popup' }),
    });
    const data = (await res.json()) as { ok?: boolean; message?: string };
    if (res.ok && data.ok) {
      setWelcomeSuccess(data.message ?? 'Use code WELCOME10 for 10% off!');
      try {
        window.localStorage.setItem(WELCOME_STORAGE_KEY, '1');
      } catch {
        // ignore
      }
    }
  };

  return (
    <>
      {/* 1. NOTIFY ME WHEN AVAILABLE MODAL */}
      <Dialog.Root
        open={Boolean(notifyMeTarget)}
        onOpenChange={(open) => {
          if (!open) storefrontStore.closeNotifyMe();
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="animate-overlay-in fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
          <Dialog.Content
            data-testid="notify-me-modal"
            onOpenAutoFocus={(e) => e.preventDefault()}
            onCloseAutoFocus={(e) => e.preventDefault()}
            className="animate-modal-in fixed top-1/2 left-1/2 z-50 max-h-[88dvh] w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl border border-[var(--color-border)] bg-white p-6 text-[var(--color-ink)] shadow-[var(--shadow-lg)] focus:outline-none"
          >
            <div className="flex items-start justify-between">
              <Dialog.Title className="flex items-center gap-2 text-xs font-semibold tracking-[0.16em] uppercase">
                <Bell className="h-4 w-4" />
                Notify Me When Available
              </Dialog.Title>
              <Dialog.Close aria-label="Close modal" className="p-1 hover:opacity-70">
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>

            {notifyMeTarget && (
              <div className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3 text-xs">
                <div className="font-semibold text-[var(--color-ink)]">
                  {notifyMeTarget.productTitle}
                </div>
                <div className="mt-1 text-[var(--color-muted)]">
                  Variant: <strong>{notifyMeTarget.optionLabel}</strong> · SKU:{' '}
                  <span className="font-mono">{notifyMeTarget.sku}</span>
                </div>
              </div>
            )}

            {notifyMsg ? (
              <div className="mt-4 flex items-start gap-2 border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{notifyMsg}</span>
              </div>
            ) : (
              <form onSubmit={handleNotifySubmit} className="mt-4 space-y-3">
                <p className="text-xs font-light text-[var(--color-muted)]">
                  Enter your email and we will send a one-time restock alert the moment this exact
                  tray is back in stock.
                </p>
                <input
                  type="email"
                  required
                  value={notifyEmail}
                  onChange={(e) => setNotifyEmail(e.target.value)}
                  placeholder="artist@yourstudio.com"
                  className="h-12 w-full rounded-xl border border-[var(--color-border-strong)] px-4 text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
                />
                {notifyErr && (
                  <p className="text-xs text-[var(--color-danger)]">{notifyErr}</p>
                )}
                <button
                  type="submit"
                  className="focal-btn h-12 w-full rounded-full bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.16em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
                >
                  Notify Me
                </button>
              </form>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* 2. BNPL INSTALLMENT INFO MODAL */}
      {flags.enableBnplBadge && (
        <Dialog.Root
          open={isBnplOpen}
          onOpenChange={(open) => {
            if (!open) storefrontStore.closeBnpl();
          }}
        >
          <Dialog.Portal>
            <Dialog.Overlay className="animate-overlay-in fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
            <Dialog.Content
              data-testid="bnpl-modal"
              onOpenAutoFocus={(e) => e.preventDefault()}
              onCloseAutoFocus={(e) => e.preventDefault()}
              className="animate-modal-in fixed top-1/2 left-1/2 z-50 max-h-[88dvh] w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl border border-[var(--color-border)] bg-white p-6 text-[var(--color-ink)] shadow-[var(--shadow-lg)] focus:outline-none"
            >
              <div className="flex items-start justify-between">
                <Dialog.Title className="flex flex-wrap items-center gap-2 text-xs font-semibold tracking-[0.16em] uppercase">
                  <OfficialPaymentIcon id="paypal" className="h-5 w-8" />
                  <OfficialPaymentIcon id="sezzle" className="h-5 w-8" />
                  <span>Buy Now, Pay Later (0% APR)</span>
                </Dialog.Title>
                <Dialog.Close aria-label="Close BNPL info" className="p-1 hover:opacity-70">
                  <X className="h-4 w-4" />
                </Dialog.Close>
              </div>
              <div className="mt-4 space-y-3 text-xs leading-relaxed text-[var(--color-muted)]">
                <p>
                  Split qualifying studio restock orders ($35+ USD) into{' '}
                  <strong className="text-[var(--color-ink)]">
                    4 interest-free bi-weekly payments
                  </strong>{' '}
                  via PayPal Pay in 4 or Sezzle at checkout.
                </p>
                <div className="grid grid-cols-4 gap-2 pt-2 text-center">
                  {['Today\n25%', 'Week 2\n25%', 'Week 4\n25%', 'Week 6\n25%'].map(
                    (step) => (
                      <div
                        key={step}
                        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-2.5 text-[11px] font-semibold whitespace-pre-line text-[var(--color-ink)]"
                      >
                        {step}
                      </div>
                    ),
                  )}
                </div>
                <p className="pt-1 text-[11px]">
                  All installment plans are calculated and settled in USD. Availability depends on
                  buyer country and provider eligibility.
                </p>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}

      {/* 3. LOCAL PICKUP DRAWER */}
      {flags.enableLocalPickup && (
        <Dialog.Root
          open={Boolean(pickupTarget)}
          onOpenChange={(open) => {
            if (!open) storefrontStore.closePickup();
          }}
        >
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
            <Dialog.Content
              data-testid="pickup-drawer"
              className="fixed top-0 right-0 bottom-0 z-50 flex w-full max-w-sm flex-col bg-white text-[var(--color-ink)] shadow-[var(--shadow-drawer)] focus:outline-none"
            >
              <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-4">
                <div>
                  <Dialog.Title className="text-xs font-semibold tracking-[0.14em] uppercase">
                    {pickupTarget?.productTitle}
                  </Dialog.Title>
                  <p className="mt-0.5 text-[11px] text-[var(--color-muted)]">
                    {pickupTarget?.variantLabel}
                  </p>
                </div>
                <Dialog.Close aria-label="Close pickup info" className="p-1 hover:opacity-70">
                  <X className="h-5 w-5" />
                </Dialog.Close>
              </div>

              <div className="space-y-4 p-5 text-xs">
                <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold tracking-[0.08em] text-[var(--color-ink)] uppercase">
                      PHAMI LASH SHOWROOM — HO CHI MINH CITY (GO VAP)
                    </span>
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-success)]">
                      Available
                    </span>
                  </div>
                  <p className="mt-3 flex items-start gap-2 text-[var(--color-ink)]">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-brand-rose)]" />
                    <span>{LEGAL_ENTITY.addressEn}</span>
                  </p>
                  <p className="mt-2.5 leading-relaxed text-[var(--color-muted)]">
                    Visiting Vietnam? Order online and pick up directly at our Go Vap showroom with{' '}
                    <strong className="text-[var(--color-ink)]">$0 shipping</strong>. Ready in{' '}
                    <strong className="text-[var(--color-ink)]">2–4 hours</strong> (Mon–Sat, 9:00 AM
                    – 6:00 PM ICT).
                  </p>

                  <div className="mt-4 flex flex-col gap-2">
                    <a
                      href="https://maps.google.com/?q=497/4+Pham+Van+Chieu+Ward+13+Go+Vap+Ho+Chi+Minh+City+Vietnam"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[var(--color-btn-primary-bg)] px-4 text-[11px] font-semibold tracking-[0.12em] text-white uppercase transition hover:bg-[var(--color-brand-rose-hover)]"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      Google Maps Directions
                    </a>
                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href={`https://wa.me/${LEGAL_ENTITY.hotlineTel.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[var(--color-border-strong)] bg-white px-3 text-[11px] font-semibold text-[var(--color-ink)] transition hover:border-[#25D366] hover:text-[#128C7E]"
                      >
                        <WhatsAppIcon className="h-4 w-4 text-[#25D366]" />
                        WhatsApp
                      </a>
                      <a
                        href="https://zalo.me/0378702898"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[var(--color-border-strong)] bg-white px-3 text-[11px] font-semibold text-[var(--color-ink)] transition hover:border-[#0068FF] hover:text-[#0068FF]"
                      >
                        <ZaloIcon className="h-4 w-4" />
                        Zalo
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}

      {/* 4. WELCOME NEWSLETTER POPUP (Feature Flagged) */}
      {flags.enableWelcomePopup && (
        <Dialog.Root
          open={welcomeOpen}
          onOpenChange={(open) => {
            if (!open) dismissWelcome();
          }}
        >
          <Dialog.Portal>
            <Dialog.Overlay className="animate-overlay-in fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
            <Dialog.Content
              data-testid="welcome-popup"
              onOpenAutoFocus={(e) => e.preventDefault()}
              onCloseAutoFocus={(e) => e.preventDefault()}
              className="animate-modal-in fixed top-1/2 left-1/2 z-50 max-h-[88dvh] w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl border border-[var(--color-border)] bg-white p-7 text-center text-[var(--color-ink)] shadow-[var(--shadow-lg)] focus:outline-none"
            >
              <button
                type="button"
                onClick={dismissWelcome}
                aria-label="Close welcome offer"
                className="absolute top-3 right-3 p-1.5 text-[var(--color-muted)] hover:text-[var(--color-ink)]"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="text-[11px] font-semibold tracking-[0.18em] text-[var(--color-muted)] uppercase">
                FIRST ORDER STUDIO PERK
              </div>
              <Dialog.Title className="mt-2 text-2xl font-semibold tracking-[0.08em] uppercase">
                GET 10% OFF YOUR FIRST ORDER
              </Dialog.Title>
              <p className="mt-2 text-xs font-light leading-relaxed text-[var(--color-muted)]">
                Join 12,000+ international lash artists for exclusive drops, free lash mapping
                charts, and instant 10% savings.
              </p>

              {welcomeSuccess ? (
                <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                  <div className="font-semibold">{welcomeSuccess}</div>
                  <button
                    type="button"
                    onClick={() => {
                      storefrontStore.setCouponCode('WELCOME10');
                      dismissWelcome();
                    }}
                    className="focal-btn mt-3 w-full rounded-full bg-[var(--color-btn-primary-bg)] py-2.5 text-[11px] font-semibold tracking-[0.14em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
                  >
                    Apply WELCOME10 &amp; Shop
                  </button>
                </div>
              ) : (
                <form onSubmit={handleWelcomeSubmit} className="mt-5 space-y-3">
                  <input
                    type="email"
                    required
                    value={welcomeEmail}
                    onChange={(e) => setWelcomeEmail(e.target.value)}
                    placeholder="Enter your email address"
                    className="h-12 w-full rounded-xl border border-[var(--color-border-strong)] px-4 text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="focal-btn h-12 w-full rounded-full bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.16em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
                  >
                    Unlock 10% Off
                  </button>
                  <button
                    type="button"
                    onClick={dismissWelcome}
                    className="text-[11px] text-[var(--color-muted)] underline hover:text-[var(--color-ink)]"
                  >
                    No thanks, I prefer paying full price
                  </button>
                </form>
              )}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}

      {/* KEYBOARD SHORTCUTS CHEATSHEET MODAL (Press '?') */}
      <Dialog.Root open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="animate-overlay-in fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
          <Dialog.Content className="animate-modal-in fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[var(--color-border)] bg-white p-6 text-[var(--color-ink)] shadow-[var(--shadow-lg)] focus:outline-none">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <Dialog.Title className="text-xs font-semibold tracking-[0.16em] uppercase">
                Keyboard Shortcuts
              </Dialog.Title>
              <Dialog.Close aria-label="Close shortcuts" className="rounded-full p-1 hover:bg-[var(--color-surface-alt)]">
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>
            <ul className="mt-4 space-y-2.5 text-xs">
              {[
                { keys: 'Ctrl+K / ⌘K / /', desc: 'Open instant product search' },
                { keys: 'Shift + C', desc: 'Open shopping cart drawer' },
                { keys: 'Shift + H', desc: 'Jump to Home page' },
                { keys: '?', desc: 'Toggle this shortcuts guide' },
                { keys: 'Esc', desc: 'Close active modal or drawer' },
              ].map((row) => (
                <li key={row.keys} className="flex items-center justify-between gap-3 border-b border-[var(--color-border)]/60 pb-2 last:border-b-0">
                  <span className="text-[var(--color-muted)]">{row.desc}</span>
                  <kbd className="rounded-md border border-[var(--color-border-strong)] bg-[var(--color-surface-alt)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--color-ink)]">
                    {row.keys}
                  </kbd>
                </li>
              ))}
            </ul>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* 5. FLOATING WIDGETS (Loyalty "Lash Cash" + Interactive Ballerina Support Mascot) */}
      {flags.enableLoyaltyWidget && (
        <div className="floating-dock-left fixed bottom-4 left-4 z-30 sm:bottom-5 sm:left-5">
          {loyaltyOpen && (
            <div className="animate-focal-fade-up mb-3 w-72 rounded-2xl border border-[var(--color-border-strong)] bg-white p-4 text-xs shadow-[var(--shadow-lg)]">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2.5">
                <span className="flex items-center gap-1.5 font-semibold tracking-[0.1em] uppercase">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--color-brand-rose)]" />
                  Lash Cash Rewards
                </span>
                <button
                  type="button"
                  onClick={() => setLoyaltyOpen(false)}
                  aria-label="Close rewards"
                  className="rounded-full p-1 hover:bg-[var(--color-surface-alt)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 font-light text-[var(--color-muted)]">
                Earn <strong>5 Lash Cash points</strong> per $1 USD spent. Redeem 500 points for
                $10 USD off any lash restock.
              </p>
              <a
                href="/pages/track-order"
                className="focal-btn mt-3 block w-full rounded-full bg-[var(--color-btn-primary-bg)] py-2.5 text-center text-[11px] font-semibold tracking-[0.12em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
              >
                Track Orders &amp; Perks
              </a>
            </div>
          )}
          <button
            type="button"
            onClick={() => setLoyaltyOpen((v) => !v)}
            data-testid="loyalty-widget-btn"
            className="focal-btn inline-flex items-center gap-2 rounded-full border border-white/15 bg-[var(--color-chrome-bg)] px-4 py-2.5 text-xs font-semibold tracking-[0.06em] text-white shadow-[var(--shadow-md)] hover:bg-[var(--color-brand-rose-hover)]"
          >
            <Gift className="h-4 w-4 text-[var(--color-brand-pastel)]" />
            <span>Lash Cash</span>
          </button>
        </div>
      )}

      {flags.enableChatWidget && (
        <div className="floating-dock-right fixed right-3 bottom-3 z-30 flex flex-col items-end sm:right-5 sm:bottom-5">
          {chatOpen && (
            <div
              data-testid="support-mascot-popover"
              className="animate-focal-fade-up mb-3 w-80 overflow-hidden rounded-2xl border border-[var(--color-border-strong)] bg-white text-xs shadow-[var(--shadow-lg)]"
            >
              <div className="flex items-center justify-between bg-gradient-to-r from-[#22201f] via-[#3a2630] to-[#9e4861] px-4 py-3 text-white">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                  <div>
                    <div className="font-semibold tracking-[0.1em] uppercase">
                      Lash Artist Support
                    </div>
                    <div className="text-[10px] font-light text-white/80">
                      Mia · Phami Lash Studio Concierge
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setChatOpen(false)}
                  aria-label="Close support chat"
                  className="rounded-full p-1 text-white/80 hover:bg-white/15 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-4">
                <p className="font-light leading-relaxed text-[var(--color-muted)]">
                  Hi lash artist! Need curl/stem pairing advice, salon wholesale quotes, or fast
                  order tracking? Choose a shortcut below:
                </p>
                <div className="mt-3.5 space-y-2">
                  <a
                    href="/pages/questions"
                    className="focal-btn block w-full rounded-full bg-[var(--color-btn-primary-bg)] py-2.5 text-center text-[11px] font-semibold tracking-[0.12em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
                  >
                    Open Guided Support
                  </a>
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href="/pages/wholesale"
                      className="rounded-full border border-[var(--color-border-strong)] py-2 text-center text-[11px] font-semibold tracking-[0.08em] text-[var(--color-ink)] uppercase transition hover:border-[var(--color-brand-rose)] hover:text-[var(--color-brand-rose)]"
                    >
                      Wholesale
                    </a>
                    <a
                      href="/pages/lash-mapping-guide"
                      className="rounded-full border border-[var(--color-border-strong)] py-2 text-center text-[11px] font-semibold tracking-[0.08em] text-[var(--color-ink)] uppercase transition hover:border-[var(--color-brand-rose)] hover:text-[var(--color-brand-rose)]"
                    >
                      Mapping Guide
                    </a>
                  </div>
                  <div className="pt-1 text-center text-[10px] text-[var(--color-muted)]">
                    Direct Hotline / WhatsApp:{' '}
                    <a
                      href={`tel:${LEGAL_ENTITY.hotlineTel}`}
                      className="font-medium text-[var(--color-ink)] underline hover:text-[var(--color-brand-rose)]"
                    >
                      {LEGAL_ENTITY.hotlineInternational}
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Interactive Cursor-Tracking Ballerina Mascot (Frameless, Tag Flush Under Shoulders) */}
          <div
            data-testid="chat-widget-btn"
            role="group"
            aria-label="Lash Artist Support Mascot"
            onClick={() => setChatOpen((v) => !v)}
            className="group flex cursor-pointer flex-col items-center select-none"
          >
            <div className="relative origin-bottom scale-[0.82] transition duration-300 group-hover:-translate-y-1 sm:scale-100">
              <Mascot
                directions="/mascots/ballerina-directions.webp"
                reactions="/mascots/ballerina-reactions.webp"
                size={80}
                label="Phami Lash Lash Artist Support mascot"
                className="drop-shadow-[0_6px_14px_rgba(34,32,31,0.24)]"
              />
            </div>
            <span className="relative z-10 -mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#22201f]/95 px-3 py-1 text-[10px] font-semibold tracking-[0.06em] text-white shadow-[0_6px_16px_rgba(34,32,31,0.28)] backdrop-blur-xs transition group-hover:border-[var(--color-brand-pastel)] group-hover:bg-[var(--color-brand-rose)]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span>Lash Artist Support</span>
            </span>
          </div>
        </div>
      )}
    </>
  );
}

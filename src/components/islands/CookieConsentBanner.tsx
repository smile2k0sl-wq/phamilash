import { useEffect, useState } from 'react';
import {
  OPEN_CONSENT_EVENT,
  hasUserDecidedConsent,
  readConsentState,
  saveConsentState,
} from '../../lib/tracking/consent';

export default function CookieConsentBanner() {
  const [open, setOpen] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    if (!hasUserDecidedConsent()) setOpen(true);
    const onOpen = () => {
      const s = readConsentState();
      setAnalytics(s.analytics);
      setMarketing(s.marketing);
      setCustomizing(true);
      setOpen(true);
    };
    window.addEventListener(OPEN_CONSENT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, onOpen);
  }, []);

  if (!open) return null;

  const commit = (a: boolean, m: boolean) => {
    saveConsentState({ analytics: a, marketing: m });
    setOpen(false);
    setCustomizing(false);
  };

  const btn = 'h-12 rounded-lg px-3.5 text-sm font-medium transition-colors';
  const rows = [
    { id: 'essential', label: 'Essential', desc: 'Required for cart, checkout and security. Always on.', checked: true, disabled: true, set: () => {} },
    { id: 'analytics', label: 'Analytics', desc: 'Google Analytics 4 and Google Tag Manager help us understand site usage.', checked: analytics, disabled: false, set: setAnalytics },
    { id: 'marketing', label: 'Marketing', desc: 'Meta and TikTok pixels measure ads and personalize offers.', checked: marketing, disabled: false, set: setMarketing },
  ];

  return (
    <div
      data-testid="cookie-consent-banner"
      role="dialog"
      aria-label="Cookie preferences"
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-[var(--color-border)] bg-[var(--color-surface)] pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(34,32,31,0.12)]"
    >
      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-4xl text-sm text-[var(--color-ink)]">
            <p className="font-medium">We value your privacy</p>
            <p className="mt-1 text-[var(--color-muted)]">
              We use essential cookies to run the store. With your permission we also use analytics and marketing cookies to improve your experience and measure ads. You can change your choice anytime.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:shrink-0">
            <button type="button" data-testid="consent-reject-all" onClick={() => commit(false, false)}
              className={`${btn} border border-[var(--color-border-strong)] text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)]`}>
              Reject non-essential
            </button>
            <button type="button" data-testid="consent-customize-btn" aria-expanded={customizing}
              onClick={() => setCustomizing((v) => !v)}
              className={`${btn} border border-[var(--color-border-strong)] text-[var(--color-ink)] hover:bg-[var(--color-surface-alt)]`}>
              Customize
            </button>
            <button type="button" data-testid="consent-accept-all" onClick={() => commit(true, true)}
              className={`${btn} bg-[var(--color-btn-primary-bg)] text-[var(--color-btn-primary-text)] hover:bg-[var(--color-btn-primary-hover)]`}>
              Accept all
            </button>
          </div>
        </div>
        {customizing && (
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {rows.map((r) => (
              <label key={r.id} className="flex items-start justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4">
                <span>
                  <span className="block text-sm font-medium text-[var(--color-ink)]">{r.label}</span>
                  <span className="mt-1 block text-xs text-[var(--color-muted)]">{r.desc}</span>
                </span>
                <input type="checkbox" data-testid={`consent-toggle-${r.id}`} className="mt-1 h-5 w-5 accent-[var(--color-brand-rose)]"
                  checked={r.checked} disabled={r.disabled} onChange={(e) => r.set(e.target.checked)} />
              </label>
            ))}
            <div className="md:col-span-3">
              <button type="button" data-testid="consent-save-prefs" onClick={() => commit(analytics, marketing)}
                className={`${btn} bg-[var(--color-btn-primary-bg)] text-[var(--color-btn-primary-text)] hover:bg-[var(--color-btn-primary-hover)]`}>
                Save preferences
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

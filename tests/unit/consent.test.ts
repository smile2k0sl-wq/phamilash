// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CONSENT_STORAGE_KEY,
  CONSENT_UPDATED_EVENT,
  DEFAULT_CONSENT,
  buildConsentModeV2Payload,
  hasUserDecidedConsent,
  readConsentState,
  saveConsentState,
} from '../../src/lib/tracking/consent';

function installWindow() {
  const store = new Map<string, string>();
  const events: CustomEvent[] = [];
  const gtag = vi.fn();
  (globalThis as any).CustomEvent = class {
    type: string;
    detail: unknown;
    constructor(type: string, init?: { detail?: unknown }) {
      this.type = type;
      this.detail = init?.detail;
    }
  };
  (globalThis as any).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    },
    dispatchEvent: (e: CustomEvent) => (events.push(e), true),
    gtag,
  };
  return { store, events, gtag };
}

describe('consent', () => {
  afterEach(() => {
    delete (globalThis as any).window;
    delete (globalThis as any).CustomEvent;
  });

  it('defaults to denied for analytics and marketing', () => {
    expect(DEFAULT_CONSENT).toEqual({ necessary: true, analytics: false, marketing: false, updatedAt: null });
    expect(readConsentState()).toEqual(DEFAULT_CONSENT);
    expect(hasUserDecidedConsent()).toBe(false);
  });

  it('maps Consent Mode v2 payload', () => {
    expect(buildConsentModeV2Payload(DEFAULT_CONSENT)).toEqual({
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'denied',
      functionality_storage: 'granted',
      security_storage: 'granted',
    });
    const p = buildConsentModeV2Payload({ ...DEFAULT_CONSENT, analytics: true });
    expect(p.analytics_storage).toBe('granted');
    expect(p.ad_storage).toBe('denied');
    const m = buildConsentModeV2Payload({ ...DEFAULT_CONSENT, marketing: true });
    expect(m.ad_user_data).toBe('granted');
    expect(m.analytics_storage).toBe('denied');
  });

  describe('persistence', () => {
    let ctx: ReturnType<typeof installWindow>;
    beforeEach(() => {
      ctx = installWindow();
    });

    it('saves, reads back, updates gtag and dispatches event', () => {
      const saved = saveConsentState({ analytics: true, marketing: false });
      expect(saved.updatedAt).not.toBeNull();
      expect(ctx.store.has(CONSENT_STORAGE_KEY)).toBe(true);
      expect(readConsentState()).toEqual(saved);
      expect(hasUserDecidedConsent()).toBe(true);
      expect(ctx.gtag).toHaveBeenCalledWith('consent', 'update', buildConsentModeV2Payload(saved));
      expect((ctx.events[0] as any).type).toBe(CONSENT_UPDATED_EVENT);
    });

    it('falls back to default on invalid JSON', () => {
      ctx.store.set(CONSENT_STORAGE_KEY, '{bad');
      expect(readConsentState()).toEqual(DEFAULT_CONSENT);
    });
  });
});

export const CONSENT_STORAGE_KEY = 'phamilash_consent_v1';
export const CONSENT_UPDATED_EVENT = 'phamilash:consent-updated';
export const OPEN_CONSENT_EVENT = 'phamilash:open-consent';

export interface ConsentPreferences {
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  updatedAt: string | null;
}

export const DEFAULT_CONSENT: ConsentPreferences = {
  necessary: true,
  analytics: false,
  marketing: false,
  updatedAt: null,
};

function hasStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function readConsentState(): ConsentPreferences {
  if (!hasStorage()) return { ...DEFAULT_CONSENT };
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONSENT };
    const parsed = JSON.parse(raw) as Partial<ConsentPreferences> | null;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.updatedAt !== 'string') {
      return { ...DEFAULT_CONSENT };
    }
    return {
      necessary: true,
      analytics: parsed.analytics === true,
      marketing: parsed.marketing === true,
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return { ...DEFAULT_CONSENT };
  }
}

export function hasUserDecidedConsent(): boolean {
  return readConsentState().updatedAt !== null;
}

export function buildConsentModeV2Payload(prefs: ConsentPreferences) {
  const analytics = prefs.analytics ? 'granted' : 'denied';
  const marketing = prefs.marketing ? 'granted' : 'denied';
  return {
    ad_storage: marketing,
    ad_user_data: marketing,
    ad_personalization: marketing,
    analytics_storage: analytics,
    functionality_storage: 'granted',
    security_storage: 'granted',
  } as const;
}

export function saveConsentState(prefs: { analytics: boolean; marketing: boolean }): ConsentPreferences {
  const next: ConsentPreferences = {
    necessary: true,
    analytics: prefs.analytics === true,
    marketing: prefs.marketing === true,
    updatedAt: new Date().toISOString(),
  };
  if (!hasStorage()) return next;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: still notify listeners for this session */
  }
  const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
  if (typeof gtag === 'function') {
    gtag('consent', 'update', buildConsentModeV2Payload(next));
  }
  window.dispatchEvent(new CustomEvent(CONSENT_UPDATED_EVENT, { detail: next }));
  return next;
}

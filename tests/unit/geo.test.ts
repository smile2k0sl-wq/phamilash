import { describe, expect, it } from 'vitest';
import { detectVisitorCountryIso2 } from '../../src/lib/utils/geo';

describe('Geo-Auto Currency Country Detection (Cloudflare Workers + Local)', () => {
  it('uses Cloudflare cf-ipcountry header automatically at the edge', () => {
    const req = new Request('https://phamilash.com/', {
      headers: { 'cf-ipcountry': 'AU' },
    });
    expect(detectVisitorCountryIso2(req, new URL(req.url))).toBe('AU');
  });

  it('allows ?geo= query override for instant local QA testing', () => {
    const req = new Request('http://127.0.0.1:4321/?geo=GB', {
      headers: { 'cf-ipcountry': 'US' },
    });
    expect(detectVisitorCountryIso2(req, new URL(req.url))).toBe('GB');
  });

  it('falls back to Accept-Language region subtag on local dev without cf-ipcountry', () => {
    const req = new Request('http://127.0.0.1:4321/', {
      headers: { 'accept-language': 'en-CA,en;q=0.9' },
    });
    expect(detectVisitorCountryIso2(req, new URL(req.url))).toBe('CA');
  });

  it('defaults cleanly to US when cf-ipcountry is unknown (XX/T1) and no region header', () => {
    const req = new Request('https://phamilash.com/', {
      headers: { 'cf-ipcountry': 'XX' },
    });
    expect(detectVisitorCountryIso2(req, new URL(req.url))).toBe('US');
  });
});

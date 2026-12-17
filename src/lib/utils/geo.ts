import { COUNTRY_MARKETS } from '../data/countries';

const VALID_ISO2 = new Set(COUNTRY_MARKETS.map((c) => c.iso2.toUpperCase()));

/**
 * Resolves visitor country ISO2 using zero-cost Cloudflare Workers edge headers
 * with local preview support (?geo=AU) and Accept-Language region fallback.
 *
 * Priority:
 * 1. ?geo=XX query parameter (for instant local/QA testing)
 * 2. Cloudflare Workers `cf-ipcountry` header (100% free at the edge)
 * 3. `accept-language` region subtag (e.g., en-AU -> AU, en-GB -> GB, vi-VN -> VN)
 * 4. Fallback: 'US'
 */
export function detectVisitorCountryIso2(request: Request, url: URL): string {
  const queryGeo = url.searchParams.get('geo')?.trim().toUpperCase();
  if (queryGeo && VALID_ISO2.has(queryGeo)) {
    return queryGeo;
  }

  const cfCountry = request.headers.get('cf-ipcountry')?.trim().toUpperCase();
  if (cfCountry && cfCountry !== 'XX' && cfCountry !== 'T1' && VALID_ISO2.has(cfCountry)) {
    return cfCountry;
  }

  const acceptLang = request.headers.get('accept-language');
  if (acceptLang) {
    // Parse ordered tags like "en-AU,en;q=0.9,vi-VN;q=0.8"
    const tags = acceptLang.split(',');
    for (const rawTag of tags) {
      const langPart = rawTag.split(';')[0]?.trim() ?? '';
      const subtags = langPart.split('-');
      if (subtags.length >= 2) {
        const region = subtags[subtags.length - 1]?.toUpperCase();
        if (region && region.length === 2 && VALID_ISO2.has(region)) {
          return region;
        }
      }
      if (langPart.toLowerCase() === 'vi') {
        return 'VN';
      }
    }
  }

  return 'US';
}

// "About this project": what the project is, without any amounts.
import type { Org, Project } from './types';

export const DEFAULT_INDUSTRIES = ['Hospitality', 'Logistics', 'Fintech', 'Health', 'Retail', 'Education', 'Real estate', 'SaaS'];
export const DEFAULT_PLATFORMS = ['Web', 'iOS', 'Android', 'Webflow', 'Shopify', 'Figma only'];

/** The agency's lists, with defaults for agencies made before these lists existed. */
export function listsOf(org: Org) {
  return { ...org.lists, industries: org.lists.industries ?? DEFAULT_INDUSTRIES, platforms: org.lists.platforms ?? DEFAULT_PLATFORMS };
}

/**
 * Returns the address to open, or null when it is not a web address.
 * "staging.harbor.com" becomes "https://staging.harbor.com"; "javascript:" and other schemes are refused.
 */
export function safeUrl(raw: string): string | null {
  const t = raw.trim();
  if (!t || /\s/.test(t)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (!u.hostname.includes('.') && u.hostname !== 'localhost') return null;
    return withScheme;
  } catch { return null; }
}

/** The address as people read it: no scheme, no trailing slash. */
export const shortUrl = (url: string) => url.replace(/^https?:\/\//i, '').replace(/\/$/, '');

/** One item per line, empty lines dropped. */
export const lines = (text: string) => text.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 30);

export const hasDetails = (p: Project) =>
  !!(p.industry || p.platforms?.length || p.summary || p.inScope?.length || p.outScope?.length || p.links?.length);

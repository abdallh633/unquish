import { MAX_LINKS } from '../payload/found.ts';
import type { ParsedPayload } from '../payload/types.ts';
import { analyseUrl, type UrlAnalysis } from './facts.ts';

/**
 * Analyses the links of a code, at most MAX_LINKS. `links` already holds every link: the code itself
 * if it is a link, fallback pages of app links, bookmarks, and links in contacts and events. If there
 * are more, the payload has the flag 'url.many-links'.
 */
export const analyseLinks = (payload: ParsedPayload): UrlAnalysis[] =>
  payload.links.slice(0, MAX_LINKS).map((link) => analyseUrl(link));

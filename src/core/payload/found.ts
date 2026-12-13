import { findLinks } from '../text/links.ts';
import { PAYLOAD_FLAGS, type PayloadFlag } from './flags.ts';

/** More links than this are not analysed one by one. Normal codes have one or two. */
export const MAX_LINKS = 10;

/** Collects the links and flags while a parser runs. */
export class Found {
  readonly #links = new Set<string>();
  readonly #flags = new Set<PayloadFlag>();

  flag(flag: PayloadFlag, when = true): void {
    if (when) this.#flags.add(flag);
  }

  /** A field that is a link as a whole. */
  link(link: string | null): void {
    if (link?.trim()) this.#links.add(link.trim());
  }

  /** Every link inside a text field. */
  linksIn(text: string | null): void {
    if (!text) return;
    for (const { link, hasScheme } of findLinks(text)) {
      this.#links.add(link);
      this.flag(hasScheme ? 'text.contains-link' : 'text.schemeless-link');
    }
  }

  /** Only links with http(s)://. For fields where 'com.example.app' is the name of an app. */
  webLinksIn(text: string | null): void {
    if (!text) return;
    for (const { link, hasScheme } of findLinks(text)) {
      if (!hasScheme) continue;
      this.#links.add(link);
      this.flag('text.contains-link');
    }
  }

  /** Same as linksIn, for fields where a link is normal and not worth a flag. */
  linksInQuietly(text: string | null): void {
    for (const { link } of findLinks(text ?? '')) this.#links.add(link);
  }

  get links(): string[] {
    return [...this.#links];
  }

  /** Always in the order of flags.ts, so that results are easy to compare. */
  get flags(): PayloadFlag[] {
    this.flag('url.many-links', this.#links.size > MAX_LINKS);
    return PAYLOAD_FLAGS.filter((flag) => this.#flags.has(flag));
  }
}

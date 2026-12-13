/** The only place with the site's name and addresses. Every other file reads them from here. */
export const site = {
  name: 'Unquish',
  slug: 'unquish',
  url: 'https://unquish.pages.dev',
  repo: 'https://github.com/abdallh633/unquish',
  tagline: 'Check a QR code before you open it',
  description:
    'See what a QR code really contains and where it goes, before you open it. Runs in your browser. Nothing is uploaded.',
  /** Name of the only Trusted Types policy: csp.config.ts allows it, trusted-types.ts creates it. */
  trustedTypesPolicy: 'unquish-worker',
} as const;

export type SiteConfig = typeof site;

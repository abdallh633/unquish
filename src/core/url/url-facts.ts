/**
 * Every fact that can be found about a link. Facts are neutral: they say what is there, never if it
 * is dangerous. The rules of Step 05 decide that. Results always use this order.
 */
export const URL_FACTS = [
  // Transport
  'url.not-openable', // No browser can open it.
  'url.http', // Plain http, without encryption.
  'url.non-default-port', // A port other than the normal one of the scheme.

  // The part before '@'
  'url.userinfo', // Has a user name in front of the host.
  'url.userinfo-looks-like-domain', // That name looks like a web address: https://bank.example@evil.test
  'url.password-in-url', // Has a password in front of the host.

  // Host
  'host.ipv4', // Numbers instead of a name.
  'host.ipv6', // Numbers instead of a name.
  'host.ip-obfuscated', // An IPv4 address in an unusual form: decimal, octal, hex or short.
  'host.private-network', // Leads to this device or the local network.
  'host.punycode', // Has letters outside a–z, or an 'xn--' label.
  'host.punycode-invalid', // An 'xn--' label that cannot be decoded.
  'host.mixed-script', // One label mixes alphabets (UTS #39, "mixed").
  'host.whole-script-confusable', // One label is fully in another alphabet and looks like Latin letters.
  'host.confusable-chars', // Single letters that look like other letters, next to Latin letters.
  'host.fullwidth-or-normalised', // Written with other characters than the browser will use.
  'host.trailing-dot', // Ends with a dot.

  // Shape of the domain
  'domain.no-registrable', // A name without a normal domain, such as 'localhost' or 'com'.
  'domain.private-suffix', // Below an ending where a company gives names to anyone (PSL, private part).
  'domain.deep-subdomain', // Four or more labels in front of the registrable domain.
  'domain.address-in-front', // Another address stands in front of the real one: 'bank.com.evil.test'.
  'domain.long-label', // A label with more than 30 characters.
  'domain.many-hyphens', // Three or more hyphens in the registrable domain.
  'domain.digits-in-letters', // A digit that can stand for a letter, between letters: 'c1ty'.
  'domain.gov-words-not-gov', // City or government words, but not a government ending.

  // Encoding
  'url.very-long', // More than 200 characters.
  'url.encoded-host', // %XX in the host.
  'url.heavy-encoding', // 30 or more %XX, or 4 or more %XX that stand for plain letters or digits.
  'url.double-encoding', // %25XX: encoded twice.
  'url.encoded-separator', // %2F, %5C, %40 or %3A in the path.
  'url.unicode-in-path', // Characters outside ASCII after the host.

  // Services
  'service.shortener', // A link shortener.
  'service.dynamic-qr', // A QR code service. The owner can change the target later.
  'service.free-hosting', // A site builder, form builder, file share or tunnel.
  'service.ipfs-gateway', // Shows files from the IPFS network.

  // Links inside the link
  'url.nested-url', // Contains another web address.
  'url.data-in-query', // Carries an email address, or a value of 100 or more characters.

  // Files
  'path.download-file', // Ends like a program, an app or a settings file.

  // Brands (data/brands.json)
  'brand.official-domain', // On our list of official domains. A good sign.
  'brand.homograph', // Looks like a brand name, with other characters: 'rnaybank', 'paypa1'.
  'brand.typosquat', // One or two letters away from a brand name.
  'brand.combosquat', // A brand name with other words around it.
  'brand.with-bait-word', // A brand name together with a word like 'login' or 'refund'.
  'brand.other-ending', // Exactly a brand name, but the ending is not on our list.
  'brand.in-subdomain', // A brand name in front of the domain of somebody else.
  'brand.in-path', // The address of a brand after the host of somebody else.
] as const;

export type UrlFact = (typeof URL_FACTS)[number];

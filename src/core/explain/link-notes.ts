import type { UrlFact } from '../url/url-facts.ts';

/**
 * One neutral sentence for every fact about a link. Like FLAG_NOTES: no words about risk, and
 * never any text from the code.
 */
export const LINK_NOTES: Record<UrlFact, string> = {
  'url.not-openable': 'A browser cannot open this link. It is incomplete or has a mistake.',
  'url.http':
    'The connection is not encrypted (http). Other people on the same network could read along.',
  'url.non-default-port': 'It uses an unusual port number. Most websites do not need one.',
  'url.userinfo':
    'There is text in front of an @ sign. Browsers ignore it when they choose the website.',
  'url.userinfo-looks-like-domain':
    'The text in front of the @ sign looks like a web address, but the link goes somewhere else.',
  'url.password-in-url': 'The link contains a password in front of the @ sign.',
  'host.ipv4':
    'It uses a number (IP address) and not a name. Public websites normally have a name.',
  'host.ipv6':
    'It uses a number (IP address) and not a name. Public websites normally have a name.',
  'host.ip-obfuscated':
    'The number (IP address) is written in an unusual form that is hard to recognise.',
  'host.private-network':
    'It leads to your own device or your local network, for example to a router or printer.',
  'host.punycode':
    'The address has letters outside a to z. Browsers may show it in a technical form that starts with xn--.',
  'host.punycode-invalid': 'A part of the address starts with xn-- but cannot be decoded.',
  'host.mixed-script': 'The address mixes letters from different alphabets in one word.',
  'host.whole-script-confusable':
    'A word in the address looks like Latin letters, but it is written in another alphabet.',
  'host.confusable-chars':
    'Some letters in the address come from outside the normal a to z and look like other letters.',
  'host.fullwidth-or-normalised':
    'The address is written with special characters. A browser changes them to normal letters.',
  'host.trailing-dot': 'The address ends with an extra dot. It still works, but it is unusual.',
  'domain.no-registrable':
    'The name is not a full web address, so it may only work in some networks.',
  'domain.private-suffix':
    'The page is on a shared service. Different people can get an address with this ending.',
  'domain.deep-subdomain':
    'There are many parts in front of the real domain. On a phone, the end may not be visible.',
  'domain.address-in-front':
    'The first part looks like a whole web address, but the website belongs to the name behind it.',
  'domain.long-label': 'A part of the address is very long.',
  'domain.many-hyphens': 'The domain has three or more hyphens.',
  'domain.digits-in-letters': 'The domain has a digit between letters, where a letter could be.',
  'domain.gov-words-not-gov':
    'It uses words of a city or government service, but it does not have a government ending.',
  'url.very-long': 'The link is longer than 200 characters.',
  'url.encoded-host': 'The address itself is written in a coded form (% signs).',
  'url.heavy-encoding': 'Large parts of the link are written in a coded form (% signs).',
  'url.double-encoding': 'Parts of the link are coded two times.',
  'url.encoded-separator': 'Characters such as / or @ are written in a coded form.',
  'url.unicode-in-path': 'The part after the domain has letters or symbols outside plain English.',
  'service.shortener': 'This is a short link. It hides the real target until you open it.',
  'service.dynamic-qr':
    'This is a link from a QR code service. Its owner can change the target at any time.',
  'service.free-hosting':
    'The page is on a service where anyone can publish pages, forms or files.',
  'service.ipfs-gateway': 'It opens a file from IPFS, a public network where anyone can put files.',
  'url.nested-url': 'There is another web address inside this link. You may be sent on to it.',
  'url.data-in-query':
    'The link carries an email address or a long code. It can tell the website who you are.',
  'path.download-file': 'It may download a program, an app or a settings file.',
  'brand.official-domain': 'The domain is on our list of official addresses of this brand.',
  'brand.homograph':
    'The domain looks like the name of a known brand, but the letters are different.',
  'brand.typosquat': 'The domain is one or two letters away from the name of a known brand.',
  'brand.combosquat':
    'The domain contains the name of a known brand, but it is not on our list of its official addresses.',
  'brand.with-bait-word':
    'The name of a known brand stands together with a word such as login, payment or support.',
  'brand.other-ending':
    'The domain has the name of a known brand, but this ending is not on our list of its official addresses. It can be a page for another country, or somebody else.',
  'brand.in-subdomain':
    'The name of a known brand is in front of the real domain. The website belongs to the real domain.',
  'brand.in-path':
    'The address of a known brand is behind the domain. The website belongs to the domain in front.',
};

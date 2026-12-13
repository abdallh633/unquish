/**
 * Neutral facts about a payload. Parsers set them, the rules of Step 05 give them a meaning.
 * The text for people is in src/core/explain/notes.ts.
 */
export const PAYLOAD_FLAGS = [
  // Any type
  'parse.malformed', // The content does not follow the rules of its format.
  'parse.too-long', // Longer than any QR code. Not parsed.
  'unicode.bidi', // Characters that change the reading direction.
  'unicode.invisible', // Characters that nobody can see.
  'unicode.control', // Control characters other than tab and line breaks.
  'scheme.obfuscated', // Tabs, line breaks or control characters hidden in a link.
  'text.contains-link', // A text field contains a link with http(s)://.
  'text.schemeless-link', // A text field contains an address without http(s)://.
  'url.many-links', // More than 10 links. Only the first 10 are analysed.

  // Files inside a link
  'data.active-content', // A data: link with a file type that can run code: HTML, SVG, XML or a script.

  // Links to apps
  'intent.fallback-url', // An Android app link with a web page for phones without the app.

  // Wi-Fi
  'wifi.open', // No password.
  'wifi.wep', // Old encryption that is easy to break.
  'wifi.hidden', // The network does not announce its name.
  'wifi.enterprise', // Login with a user account (EAP).

  // Messages and calls
  'email.prefilled-body', // The message is already written.
  'email.many-recipients', // More than one recipient, all fields together.
  'email.hidden-recipients', // Has BCC recipients.
  'sms.prefilled-body', // The message is already written.
  'sms.short-code', // Sent to a number with 3 to 6 digits.
  'tel.short-code', // A number with 3 to 6 digits.
  'tel.ussd', // Contains * or #, so the phone or network runs it as a command.

  // Contacts and calendar
  'contact.remote-photo', // The photo is a web address.
  'contact.many-entries', // More than five phone numbers and email addresses together.
  'contact.many-cards', // More than one contact. Only the first one is parsed.
  'calendar.has-alarm', // Sets a reminder.
  'calendar.has-attachment', // Has attached files or links.
  'calendar.many-events', // More than one event. Only the first one is parsed.

  // Login codes
  'otpauth.secret', // Contains the secret of a two-factor login.
  'otpauth.issuer-mismatch', // Names two different services.
  'otpauth.migration', // Export of an authenticator app, with one or more secrets.

  // Payments
  'crypto.amount-set', // The amount is already filled in.
  'crypto.address-invalid', // The address has a wrong form or checksum.
  'crypto.contract-call', // Runs a function of a smart contract, other than a normal token payment.
  'upi.amount-set', // The amount is already filled in.
  'upi.not-payment', // A UPI action other than 'pay', for example a mandate.
  'emvco.crc-invalid', // The checksum is missing or wrong.
  'emvco.dynamic', // Made for one payment.
  'emvco.amount-set', // The amount is already filled in.
  'emvco.fee-set', // Adds a tip or a fee.
  'emvco.unknown-tag', // Has a field that the standard keeps for later use.
  'epc.iban-invalid', // The IBAN has a wrong length or checksum.
  'epc.amount-set', // The amount is already filled in.
] as const;

export type PayloadFlag = (typeof PAYLOAD_FLAGS)[number];

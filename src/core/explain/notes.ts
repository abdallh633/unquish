import type { PayloadFlag } from '../payload/flags.ts';

/**
 * One neutral sentence for every flag. Words like "safe" or "dangerous" do not belong here: the
 * rules of Step 05 decide about the risk.
 */
export const FLAG_NOTES: Record<PayloadFlag, string> = {
  'parse.malformed':
    'This code does not fully follow the rules of its format. Another app may read it differently.',
  'parse.too-long': 'This text is longer than a QR code can hold, so we did not look inside.',
  'unicode.bidi':
    'It contains hidden characters that change the reading direction. The text can look different from what it really is.',
  'unicode.invisible': 'It contains characters that you cannot see. We show them as markers.',
  'unicode.control': 'It contains control characters. We show them as markers.',
  'scheme.obfuscated':
    'Tabs, line breaks or control characters are hidden in the link. A browser takes them out before it opens the link.',
  'text.contains-link': 'There is a web link inside the text.',
  'text.schemeless-link':
    'There is a web address inside the text, written without https:// in front.',
  'url.many-links': 'It contains more than 10 links. We only look at the first 10.',
  'data.active-content': 'The file inside this link is of a kind that can run a program.',
  'intent.fallback-url': 'If the app is not installed, your phone would open a web page instead.',
  'wifi.open': 'This network has no password. Other people nearby can join it too.',
  'wifi.wep': 'This network uses WEP, an old protection that is easy to break.',
  'wifi.hidden': 'This network does not show its name in the list of networks.',
  'wifi.enterprise': 'This network asks for a user account, like many companies and schools do.',
  'email.prefilled-body': 'The text of the email is already written.',
  'email.many-recipients': 'The email goes to more than one address.',
  'email.hidden-recipients': 'The email has hidden recipients (BCC). The others cannot see them.',
  'sms.prefilled-body': 'The text of the message is already written.',
  'sms.short-code':
    'The message goes to a short number. Some short numbers cost more than a normal message.',
  'tel.short-code': 'This is a short number. What it costs depends on your country and provider.',
  'tel.ussd':
    'It contains * or #. Such numbers can be commands for your phone or network, for example to forward your calls.',
  'contact.remote-photo':
    'The photo is on a website. When it loads, that website can see your internet address.',
  'contact.many-entries': 'This contact has more than five phone numbers and email addresses.',
  'contact.many-cards': 'The code contains more than one contact. We show the first one.',
  'calendar.has-alarm': 'The event sets a reminder.',
  'calendar.has-attachment': 'The event has an attachment.',
  'calendar.many-events': 'The code contains more than one event. We show the first one.',
  'otpauth.secret':
    'It contains the secret of a two-step login. Anyone who has it can create the same login codes. Do not share it.',
  'otpauth.issuer-mismatch': 'It names two different services. Normally both names are the same.',
  'otpauth.migration':
    'This is an export from an authenticator app. It can contain the secrets of many accounts.',
  'crypto.amount-set': 'The amount is already filled in.',
  'crypto.address-invalid': 'The address is not complete or has a typing error.',
  'crypto.contract-call':
    'It runs a function of a smart contract. That can do more than a simple payment.',
  'upi.amount-set': 'The amount is already filled in.',
  'upi.not-payment': 'This is not a normal payment. It starts another action in a UPI app.',
  'emvco.crc-invalid':
    'The checksum is wrong or missing. The code was changed, or it was not made correctly.',
  'emvco.dynamic': 'The code was made for one payment only.',
  'emvco.amount-set': 'The amount is already filled in.',
  'emvco.fee-set': 'The code adds a tip or a fee.',
  'emvco.unknown-tag': 'It has a field that the payment standard does not define yet.',
  'epc.iban-invalid': 'The IBAN is not correct. Its length or its check digits are wrong.',
  'epc.amount-set': 'The amount is already filled in.',
};

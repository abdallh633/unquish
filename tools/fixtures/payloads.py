"""The fake QR code contents. Only reserved domains and invented companies."""

import base64
import urllib.parse


def emv_field(tag: str, value: str) -> str:
    return f"{tag}{len(value):02d}{value}"


def crc16_ccitt(data: bytes) -> int:
    crc = 0xFFFF
    for byte in data:
        crc ^= byte << 8
        for _ in range(8):
            crc = (crc << 1) ^ 0x1021 if crc & 0x8000 else crc << 1
            crc &= 0xFFFF
    return crc


def emvco() -> str:
    """A merchant payment code. The checksum covers everything, including its own tag and length."""
    body = "".join(
        [
            emv_field("00", "01"),
            emv_field("01", "11"),
            emv_field("26", emv_field("00", "example.northwind") + emv_field("01", "000123456")),
            emv_field("52", "7523"),
            emv_field("53", "978"),
            emv_field("54", "4.50"),
            emv_field("58", "XX"),
            emv_field("59", "Northwind Parking"),
            emv_field("60", "Exampleville"),
            "6304",
        ]
    )
    return f"{body}{crc16_ccitt(body.encode()):04X}"


def proto(field: int, value: bytes) -> bytes:
    """One protobuf field with its length, for values under 128 bytes."""
    return bytes([field << 3 | 2, len(value)]) + value


def otp_migration() -> str:
    """The export form of an authenticator app, with two invented accounts."""
    accounts = b"".join(
        proto(1, proto(1, secret) + proto(2, name) + proto(3, b"Example"))
        for secret, name in ((b"not-a-real-secret", b"demo@example.com"), (b"also-fake", b"test"))
    )
    data = base64.b64encode(accounts + bytes([2 << 3, 1])).decode()
    return "otpauth-migration://offline?data=" + urllib.parse.quote(data, safe="")


def wrong_checksum(code: str) -> str:
    """Another amount with the old checksum, like on a changed sticker."""
    return code.replace("4.50", "9.50")


def epc(iban: str) -> str:
    lines = ["BCD", "002", "1", "SCT", "", "Northwind Parking", iban, "EUR12.30", "", "", "Zone 12"]
    return "\n".join(lines)


SHOP = "https://shop.example/menu"
PARKING = "https://pay.northwind-parking.example/zone/12"
STICKER = "https://northwind-parking.pay-now.test/zone/12"

LONG_URL = "https://www.example.com/track?" + "&".join(
    f"p{i:03d}=value{(i * 7919) % 100000:05d}" for i in range(92)
)

PAYLOADS: dict[str, str] = {
    "url-https": PARKING,
    "url-http": "http://example.com/login",
    "wifi": "WIFI:T:WPA;S:Northwind Guest;P:not-a-real-password;H:false;;",
    "wifi-open": "WIFI:T:nopass;S:Northwind Guest;;",
    "url-menu": "https://www.example.com/menu",
    "mailto": "mailto:help@example.com?subject=Parking%20fine&body=Hello",
    "sms": "SMSTO:+15550100:PARK 12",
    "tel": "tel:+15550100",
    "geo": "geo:48.8584,2.2945?q=Meeting%20point",
    "vcard": "BEGIN:VCARD\r\nVERSION:3.0\r\nN:Doe;Alex\r\nFN:Alex Doe\r\nORG:Example Bank\r\n"
    "TEL:+15550101\r\nEMAIL:alex@example.com\r\nEND:VCARD",
    "mecard": "MECARD:N:Doe,Alex;TEL:+15550101;EMAIL:alex@example.com;;",
    "ical": "BEGIN:VEVENT\r\nSUMMARY:Example Bank meeting\r\nDTSTART:20300115T090000Z\r\n"
    "DTEND:20300115T100000Z\r\nLOCATION:Room 4\r\nEND:VEVENT",
    "otpauth": "otpauth://totp/Example:demo@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Example",
    "bitcoin": "bitcoin:bc1qexampleexampleexampleexampleexample00?amount=0.001",
    "emvco": emvco(),
    "intent": "intent://scan/#Intent;scheme=example;package=com.example.app;end",
    "app-link": "exampleapp://open/payment?id=42",
    "javascript": "javascript:alert(1)",
    "data-uri": "data:text/html,<script>alert(1)</script>",
    "text": "Table 7. Ask our staff for the menu.",
    "text-unicode": "Привет, 世界! مرحبا, καλημέρα, naïve café",
    "url-lookalike": "https://paymeter-c1ty.test/pay",
    "url-long": LONG_URL,
    "matmsg": "MATMSG:TO:help@example.com;SUB:Parking fine;BODY:See https://pay.example/1;;",
    "sms-body": "sms:+15550100?body=PARK%2012",
    "tel-ussd": "tel:**21*15550100%23",
    "geo-label": "geo:0,0?q=48.8584,2.2945(Northwind%20Parking)",
    "bookmark": "MEBKM:TITLE:Menu;URL:https\\://shop.example/menu;;",
    "vcard-21-qp": "BEGIN:VCARD\r\nVERSION:2.1\r\n"
    "N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:M=C3=BCller;J=C3=B6rg\r\n"
    "TEL;CELL:+15550101\r\nEND:VCARD",
    "vcard-photo-url": "BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Alex Doe\r\n"
    "PHOTO;VALUE=URI:https://photos.example/alex.jpg\r\nEND:VCARD",
    "ical-attach": "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nSUMMARY:Invoice due\r\n"
    "DTSTART;TZID=Europe/Berlin:20300115T090000\r\nATTACH:https://files.example/invoice.pdf\r\n"
    "END:VEVENT\r\nEND:VCALENDAR",
    "otpauth-migration": otp_migration(),
    "ethereum-transfer": f"ethereum:0x{'1' * 40}@1/transfer?address=0x{'2' * 40}&uint256=5000000",
    "lightning": f"lightning:lnbc2500u1{'fake' * 12}",
    "upi": "upi://pay?pa=northwind@examplebank&pn=Northwind%20Parking&am=45.50&cu=INR&tn=Zone%2012",
    "emvco-wrong-crc": wrong_checksum(emvco()),
    "epc": epc("DE89370400440532013000"),
    "epc-wrong-iban": epc("DE89370400440532013001"),
    "javascript-obfuscated": " JaVa\tScr\nipt:alert(1)",
    "text-bidi": "Invoice \u202efdp.exe\u202c from Example Bank",
    "wifi-escaped": r'WIFI:T:WPA;S:Caf\;e \"Northwind\";P:not\:real;;',
    # Link tricks. The 'o' in the first two is a Cyrillic letter.
    "url-homograph": "https://n\u043erthwind-bank.test/login",
    "url-homograph-xn": "https://xn--nrthwind-bank-i7k.test/login",
    "url-userinfo": "https://www.northwind-bank.example@evil.test/login",
    "url-ip-decimal": "http://3405803783/pay",
    "url-shortener": "https://bit.ly/unquish-example",
    "url-dynamic-qr": "https://qrco.de/unquish-example",
    "url-subdomain": "https://northwind-bank.example.secure.login.account.evil.test/",
    "url-redirect": "https://example.com/login?redirect=https%3A%2F%2Fevil.test%2Fcollect",
    "url-download": "https://files.example/northwind-parking.apk",
    "intent-lookalike": "intent://pay/#Intent;scheme=exampleapp;package=com.example.app;"
    "S.browser_fallback_url=https%3A%2F%2Fpaymeter-c1ty.test%2Fpay;end",
}

# What src/core/payload must make of each content. The name starts with the type in most cases.
OTHER_TYPES = {
    "mailto": "email",
    "matmsg": "email",
    "vcard": "contact",
    "mecard": "contact",
    "ical": "calendar",
    "bitcoin": "crypto",
    "ethereum": "crypto",
    "lightning": "crypto",
    "app": "app-link",
    "data": "data-uri",
}


def payload_type(name: str) -> str:
    start = name.split("-")[0]
    return OTHER_TYPES.get(start, start)

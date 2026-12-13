"""The fake QR code contents. Only reserved domains and invented companies."""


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
}

"""Makes the QR code test images and their answer key, tests/fixtures/qr/expected.json.

    npm run fixtures              write the images
    npm run fixtures -- --check   make them again in a temporary folder and compare

The pixels must be the same on Windows and Linux. So all image effects use whole-number maths
here, because the rounding inside image libraries can differ between builds.
"""

import argparse
import hashlib
import io
import json
import math
import sys
import tempfile
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import segno
from PIL import Image
from payloads import LONG_URL, PARKING, PAYLOADS, SHOP, STICKER, payload_type

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "tests" / "fixtures" / "qr"
WHITE = 255

# Grayscale pixels, as int64 so that the maths below cannot overflow.
Pixels = np.ndarray


def qr(content: str | bytes, scale: int = 6, ecc: str = "m", version: int | None = None) -> Pixels:
    """A QR code with its white border. Always in byte mode, so the bytes are known."""
    data = content.encode("utf-8") if isinstance(content, str) else content
    code = segno.make(data, error=ecc, version=version, mode="byte", micro=False, boost_error=False)
    modules = np.array([list(row) for row in code.matrix], dtype=np.int64)
    pixels = np.pad(np.where(modules == 1, 0, WHITE), 4, constant_values=WHITE)
    return np.kron(pixels, np.ones((scale, scale), dtype=np.int64))


def on_canvas(width: int, height: int, *items: tuple[Pixels, int, int], paper: int = WHITE) -> Pixels:
    """Puts images on an empty page at (x, y). Later ones cover earlier ones."""
    page = np.full((height, width), paper, dtype=np.int64)
    for pixels, x, y in items:
        page[y : y + pixels.shape[0], x : x + pixels.shape[1]] = pixels
    return page


def sample(source: Pixels, x: np.ndarray, y: np.ndarray) -> Pixels:
    """Reads the image at fractional positions (bilinear). Outside the image is white."""
    padded = np.pad(source, 1, constant_values=WHITE)
    height, width = padded.shape
    fx = np.clip(np.floor((x + 1) * 256).astype(np.int64), 0, (width - 1) * 256 - 1)
    fy = np.clip(np.floor((y + 1) * 256).astype(np.int64), 0, (height - 1) * 256 - 1)
    ix, iy, wx, wy = fx >> 8, fy >> 8, fx & 255, fy & 255
    top = padded[iy, ix] * (256 - wx) + padded[iy, ix + 1] * wx
    bottom = padded[iy + 1, ix] * (256 - wx) + padded[iy + 1, ix + 1] * wx
    return (top * (256 - wy) + bottom * wy + 32768) >> 16


def grid(width: int, height: int) -> tuple[np.ndarray, np.ndarray]:
    y, x = np.mgrid[0:height, 0:width].astype(np.float64)
    return x, y


def rotate(source: Pixels, degrees: int) -> Pixels:
    height, width = source.shape
    # Rounded, because the last digits of sin and cos can differ between systems.
    cos = round(math.cos(math.radians(degrees)), 9)
    sin = round(math.sin(math.radians(degrees)), 9)
    out_width = math.ceil(abs(width * cos) + abs(height * sin) - 1e-6)
    out_height = math.ceil(abs(width * sin) + abs(height * cos) - 1e-6)
    x, y = grid(out_width, out_height)
    x, y = x - (out_width - 1) / 2, y - (out_height - 1) / 2
    return sample(
        source,
        cos * x + sin * y + (width - 1) / 2,
        cos * y - sin * x + (height - 1) / 2,
    )


def perspective(source: Pixels, tilt_x: float, tilt_y: float) -> Pixels:
    """As if the code was photographed from the side."""
    height, width = source.shape
    x, y = grid(width, height)
    x, y = x / width - 0.5, y / height - 0.5
    depth = 1 + tilt_x * x + tilt_y * y
    return sample(source, (1.15 * x / depth + 0.5) * width, (1.15 * y / depth + 0.5) * height)


def resize(source: Pixels, width: int) -> Pixels:
    """Shrinks a square image by averaging, like a camera sensor does."""
    size = source.shape[0]
    enlarged = np.kron(source, np.ones((width, width), dtype=np.int64))
    blocks = enlarged.reshape(width, size, width, size)
    return blocks.sum(axis=(1, 3)) // (size * size)


def blur(source: Pixels, radius: int) -> Pixels:
    """Three box blurs, which is close to a Gaussian blur."""
    size = 2 * radius + 1
    result = source
    for _ in range(3):
        for axis in (0, 1):
            pad = [(0, 0), (0, 0)]
            pad[axis] = (radius + 1, radius)
            total = np.cumsum(np.pad(result, pad, mode="edge"), axis=axis)
            length = total.shape[axis]
            window = np.take(total, range(size, length), axis) - np.take(
                total, range(length - size), axis
            )
            result = window // size
    return result


def noise(source: Pixels, strength: int, seed: int) -> Pixels:
    offsets = np.random.Generator(np.random.PCG64(seed)).integers(
        -strength, strength + 1, size=source.shape
    )
    return np.clip(source + offsets, 0, WHITE)


def levels(source: Pixels, dark: int, light: int) -> Pixels:
    return dark + source * (light - dark) // WHITE


def uneven_light(source: Pixels) -> Pixels:
    """Bright in one corner, dark in the opposite one."""
    height, width = source.shape
    y, x = np.mgrid[0:height, 0:width]
    light = 256 - 170 * (x + y) // (width + height)
    return (levels(source, 30, 250) * light) >> 8


def cover(source: Pixels, x: float, y: float, width: float, height: float) -> Pixels:
    """Hides a part of the image. The numbers are fractions of its size."""
    result = source.copy()
    rows, columns = source.shape
    result[
        int(y * rows) : int((y + height) * rows), int(x * columns) : int((x + width) * columns)
    ] = 128
    return result


def stripes(seed: int) -> Pixels:
    widths = np.random.Generator(np.random.PCG64(seed)).integers(1, 5, size=60) * 3
    row = np.concatenate([np.full(w, 0 if i % 2 == 0 else WHITE) for i, w in enumerate(widths)])
    return np.pad(np.tile(row, (160, 1)), 30, constant_values=WHITE).astype(np.int64)


def photo_like() -> Pixels:
    y, x = np.mgrid[0:360, 0:480]
    sky = 220 - y // 4
    hills = 90 + ((x * x // 300 + y * 2) % 60)
    return np.where(y < 180 + (x * (480 - x)) // 900, sky, hills).astype(np.int64)


@dataclass(frozen=True)
class Fixture:
    name: str
    make: Callable[[], Pixels]
    expect: str = "decode"
    codes: tuple[str | bytes, ...] = ()
    jpeg_quality: int | None = None
    payload_type: str | None = None

    @property
    def file(self) -> str:
        return f"{self.name}.{'jpg' if self.jpeg_quality else 'png'}"


def fixtures() -> list[Fixture]:
    binary = bytes([0x00, 0xFF, 0xFE, 0x80, 0x01, 0xC3, 0x28, 0xA0, 0xA1, 0x9F, 0x10, 0x02])
    latin1 = "Café Northwind, Straße 5".encode("latin-1")
    shop = lambda **options: qr(SHOP, **options)  # noqa: E731
    best = "best-effort"
    none = "none"

    def side_by_side() -> Pixels:
        return on_canvas(620, 320, (shop(), 20, 30), (qr("tel:+15550100"), 340, 40))

    def three() -> Pixels:
        return on_canvas(
            640, 640, (shop(), 10, 20), (qr(PAYLOADS["wifi"]), 330, 20), (qr(PAYLOADS["text"]), 150, 360)
        )

    def sticker() -> Pixels:
        # Covers only the corner without a finder pattern, so the old code still works.
        old, new = qr(PARKING, scale=12, ecc="h"), qr(STICKER, scale=4)
        size = old.shape[0]
        return on_canvas(size + 60, size + 60, (old, 0, 0), (new, size - 130, size - 130))

    def same_site() -> Pixels:
        return on_canvas(620, 320, (shop(), 20, 30), (qr("https://shop.example/wifi"), 340, 30))

    def app_stores() -> Pixels:
        return on_canvas(620, 320, (shop(), 20, 30), (qr("https://northwind.example/app"), 340, 30))

    return [
        Fixture("clean/v1-ecc-l", lambda: qr("example.com", ecc="l", version=1), codes=("example.com",)),
        *(
            Fixture(f"clean/url-ecc-{ecc}", lambda ecc=ecc: shop(ecc=ecc), codes=(SHOP,))
            for ecc in "lmqh"
        ),
        Fixture("clean/v20-ecc-h", lambda: shop(ecc="h", version=20, scale=4), codes=(SHOP,)),
        Fixture("clean/v40-ecc-l", lambda: shop(ecc="l", version=40, scale=4), codes=(SHOP,)),
        *(
            Fixture(
                f"payload/{name}",
                lambda content=content: qr(content, ecc="l" if len(content) > 500 else "m", scale=4),
                codes=(content,),
                payload_type=payload_type(name),
            )
            for name, content in PAYLOADS.items()
        ),
        Fixture("binary/not-utf8", lambda: qr(binary), codes=(binary,)),
        Fixture("binary/latin1-text", lambda: qr(latin1), codes=(latin1,)),
        *(
            Fixture(f"geometry/rot{angle}", lambda angle=angle: rotate(shop(), angle), codes=(SHOP,))
            for angle in (15, 45, 90, 180)
        ),
        Fixture("geometry/perspective", lambda: perspective(shop(scale=10), 0.35, 0.2), codes=(SHOP,)),
        Fixture("geometry/mirrored", lambda: shop()[:, ::-1], best, (SHOP,)),
        Fixture("quality/blur-light", lambda: blur(shop(scale=8), 2), codes=(SHOP,)),
        Fixture("quality/blur-strong", lambda: blur(shop(scale=8), 4), best, (SHOP,)),
        Fixture("quality/low-contrast", lambda: levels(shop(), 120, 165), codes=(SHOP,)),
        Fixture("quality/uneven-light", lambda: uneven_light(shop()), codes=(SHOP,)),
        Fixture("quality/noise", lambda: noise(levels(shop(), 50, 205), 50, 1), codes=(SHOP,)),
        Fixture("quality/jpeg-30", lambda: shop(), codes=(SHOP,), jpeg_quality=30),
        Fixture("quality/tiny-58px", lambda: qr("example.com", ecc="l", scale=2), codes=("example.com",)),
        Fixture("quality/tiny-60px-soft", lambda: resize(shop(scale=4), 60), best, (SHOP,)),
        Fixture("quality/huge-4000px", lambda: on_canvas(4000, 4000, (shop(scale=90), 300, 350)), codes=(SHOP,)),
        Fixture(
            "quality/huge-small-code",
            lambda: on_canvas(4000, 3000, (shop(scale=5), 2900, 2100), paper=200),
            codes=(SHOP,),
        ),
        Fixture("inverted/url", lambda: WHITE - shop(), codes=(SHOP,)),
        Fixture("inverted/soft", lambda: levels(WHITE - shop(), 40, 210), codes=(SHOP,)),
        Fixture("damaged/ecc-h-10-percent", lambda: cover(shop(ecc="h"), 0.4, 0.4, 0.32, 0.32), codes=(SHOP,)),
        Fixture("damaged/half-covered", lambda: cover(shop(), 0, 0.5, 1, 0.5), none),
        Fixture("multiple/two", side_by_side, codes=(SHOP, "tel:+15550100")),
        Fixture("multiple/three", three, codes=(SHOP, PAYLOADS["wifi"], PAYLOADS["text"])),
        Fixture("multiple/sticker", sticker, codes=(PARKING, STICKER)),
        Fixture("multiple/same-site", same_site, codes=(SHOP, "https://shop.example/wifi")),
        Fixture("multiple/two-sites", app_stores, codes=(SHOP, "https://northwind.example/app")),
        Fixture("not-qr/blank", lambda: on_canvas(300, 300), none),
        Fixture("not-qr/noise", lambda: noise(on_canvas(240, 240, paper=128), 127, 2), none),
        Fixture("not-qr/barcode-stripes", lambda: stripes(3), none),
        Fixture("not-qr/photo-like", photo_like, none),
    ]


def encode(fixture: Fixture) -> bytes:
    image = Image.fromarray(fixture.make().astype(np.uint8))
    buffer = io.BytesIO()
    # A new image has no metadata, so there is nothing to strip.
    if fixture.jpeg_quality:
        image.save(buffer, "JPEG", quality=fixture.jpeg_quality)
    else:
        image.save(buffer, "PNG", optimize=True)
    return buffer.getvalue()


def pixel_hash(path: Path) -> str:
    """Hash of the pixels, not the file: compression can differ between systems."""
    with Image.open(path) as image:
        return hashlib.sha256(image.convert("RGBA").tobytes()).hexdigest()


def answer(content: str | bytes) -> dict[str, str | None]:
    if isinstance(content, str):
        return {"text": content, "bytesHex": None}
    return {"text": None, "bytesHex": content.hex()}


def generate(folder: Path) -> list[dict]:
    entries = []
    for fixture in fixtures():
        path = folder / fixture.file
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(encode(fixture))
        entries.append(
            {
                "file": fixture.file,
                "group": fixture.name.split("/")[0],
                "expect": fixture.expect,
                "codes": [answer(content) for content in fixture.codes],
                **({"payloadType": fixture.payload_type} if fixture.payload_type else {}),
                "pixelSha256": pixel_hash(path),
            }
        )
    return entries


def check() -> int:
    expected = json.loads((OUTPUT / "expected.json").read_text("utf-8"))
    with tempfile.TemporaryDirectory() as folder:
        current = generate(Path(folder))
    problems = [
        f"{new['file']}: the generator now gives a different result"
        for new in current
        if new not in expected
    ]
    names = {entry["file"] for entry in current}
    problems += [f"{e['file']}: not made by the generator" for e in expected if e["file"] not in names]
    images = {p.relative_to(OUTPUT).as_posix() for p in OUTPUT.rglob("*") if p.suffix in (".png", ".jpg")}
    problems += [f"{name}: not in expected.json" for name in sorted(images - names)]
    for entry in expected:
        path = OUTPUT / entry["file"]
        if not path.exists():
            problems.append(f"{entry['file']}: the image is missing")
        elif pixel_hash(path) != entry["pixelSha256"]:
            problems.append(f"{entry['file']}: the saved image does not match its hash")
    print("\n".join(problems) or f"{len(current)} test images are up to date.")
    return 1 if problems else 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="compare only, change nothing")
    if parser.parse_args().check:
        return check()
    entries = generate(OUTPUT)
    text = json.dumps(entries, ensure_ascii=False, indent=2) + "\n"
    (OUTPUT / "expected.json").write_text(text, "utf-8", newline="\n")
    print(f"Wrote {len(entries)} test images.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

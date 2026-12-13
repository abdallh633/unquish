export interface Point {
  x: number;
  y: number;
}

/** RGBA pixels. The browser's ImageData fits this shape. */
export interface PixelImage {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** One QR code. Everything in it is attacker-controlled. */
export interface DecodedCode {
  /** The content as text. For binary content this is only a guess: use `bytes`. */
  text: string;
  /** The exact bytes in the code. */
  bytes: Uint8Array;
  isUtf8: boolean;
  /** True when the content is data, not text in any alphabet we know. */
  isBinary: boolean;
  /** Corners in the pixels of the decoded image, which can be smaller than the photo. */
  position: { topLeft: Point; topRight: Point; bottomRight: Point; bottomLeft: Point };
  /** 'QRCode', 'MicroQRCode' or another name from the decoder. */
  format: string;
  ecLevel?: string;
  version?: number;
}

export type DecodeError =
  | 'not-image'
  | 'too-large'
  | 'timeout'
  | 'decoder-failed'
  /** A newer photo replaced this one. The UI ignores it. */
  | 'cancelled';

export type DecodeResult =
  { ok: true; codes: DecodedCode[]; ms: number } | { ok: false; error: DecodeError };

import type { DecodeError, PixelImage } from '../core/decode/types.ts';
import type { CodeReport } from '../core/report.ts';

export interface DecodeRequest {
  id: number;
  image: PixelImage;
}

export type ScanResult =
  { ok: true; codes: CodeReport[]; ms: number } | { ok: false; error: DecodeError };

export type DecodeResponse =
  /** The decoder is loaded and starts on the image now. The time limit counts from here. */
  { id: number; type: 'started' } | { id: number; type: 'done'; result: ScanResult };

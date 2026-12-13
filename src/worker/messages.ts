import type { DecodeResult, PixelImage } from '../core/decode/types.ts';

export interface DecodeRequest {
  id: number;
  image: PixelImage;
}

export type DecodeResponse =
  /** The decoder is loaded and starts on the image now. The time limit counts from here. */
  { id: number; type: 'started' } | { id: number; type: 'done'; result: DecodeResult };

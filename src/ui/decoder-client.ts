import type { DecodeResult } from '../core/decode/types.ts';
import decoderWorkerUrl from '../worker/decoder.worker.ts?worker&url';
import type { DecodeRequest, DecodeResponse } from '../worker/messages.ts';
import { loadImage } from './image-loader.ts';
import { createWorker } from './trusted-types.ts';

export interface DecoderClient {
  decodeFile(file: Blob): Promise<DecodeResult>;
  /** Moves the pixels to the worker: `image` is empty afterwards. */
  decodeImageData(image: ImageData): Promise<DecodeResult>;
}

interface Options {
  startWorker?: () => Worker;
  load?: typeof loadImage;
  /** Time to download and start the decoder. */
  loadTimeoutMs?: number;
  /** Time for one image. A crafted image must not keep the decoder busy forever. */
  decodeTimeoutMs?: number;
  /** An unused worker is stopped, because its memory can still hold the last photo. */
  idleMs?: number;
}

/**
 * Talks to the decoder worker. The worker starts with the first image, so the page itself loads
 * fast. Only one image is decoded at a time: a new one cancels the old one.
 */
export function createDecoderClient({
  startWorker = () => createWorker(decoderWorkerUrl, { type: 'module' }),
  load = loadImage,
  loadTimeoutMs = 30_000,
  decodeTimeoutMs = 8_000,
  idleMs = 30_000,
}: Options = {}): DecoderClient {
  let worker: Worker | null = null;
  let lastId = 0;
  let finishCurrent: ((result: DecodeResult) => void) | null = null;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;

  const stopWorker = () => {
    clearTimeout(idleTimer);
    worker?.terminate();
    worker = null;
  };

  /** Cancels the current image and returns the id of the new one. */
  const begin = () => {
    finishCurrent?.({ ok: false, error: 'cancelled' });
    return ++lastId;
  };

  const run = (id: number, image: ImageData) =>
    new Promise<DecodeResult>((resolve) => {
      clearTimeout(idleTimer);
      let timer: ReturnType<typeof setTimeout> | undefined;

      const finish = (result: DecodeResult) => {
        clearTimeout(timer);
        finishCurrent = null;
        // After any error the worker can be stuck or broken. The next image gets a new one.
        if (result.ok) idleTimer = setTimeout(stopWorker, idleMs);
        else stopWorker();
        resolve(result);
      };
      const limit = (ms: number) => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          finish({ ok: false, error: 'timeout' });
        }, ms);
      };

      finishCurrent = finish;
      limit(loadTimeoutMs);
      try {
        worker ??= startWorker();
        worker.onmessage = ({ data }: MessageEvent<DecodeResponse>) => {
          if (data.id !== id) return;
          if (data.type === 'started') limit(decodeTimeoutMs);
          else finish(data.result);
        };
        worker.onerror = () => {
          finish({ ok: false, error: 'decoder-failed' });
        };
        const request: DecodeRequest = {
          id,
          image: { data: image.data, width: image.width, height: image.height },
        };
        worker.postMessage(request, [image.data.buffer]);
      } catch {
        finish({ ok: false, error: 'decoder-failed' });
      }
    });

  return {
    async decodeFile(file) {
      const id = begin();
      const loaded = await load(file);
      // A newer image arrived while this one was loading.
      if (id !== lastId) return { ok: false, error: 'cancelled' };
      return loaded.ok ? run(id, loaded.image) : loaded;
    },
    decodeImageData(image) {
      return run(begin(), image);
    },
  };
}

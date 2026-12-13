import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDecoderClient } from '../../src/ui/decoder-client.ts';
import type { DecodeRequest, DecodeResponse, ScanResult } from '../../src/worker/messages.ts';

/** A worker that only answers when the test tells it to. */
class FakeWorker {
  onmessage: ((event: { data: DecodeResponse }) => void) | null = null;
  onerror: (() => void) | null = null;
  requests: DecodeRequest[] = [];
  terminated = false;
  postMessage(request: DecodeRequest) {
    this.requests.push(request);
  }
  terminate() {
    this.terminated = true;
  }
  started() {
    this.onmessage?.({ data: { id: this.requests.at(-1)?.id ?? -1, type: 'started' } });
  }
  done(result: ScanResult = found) {
    this.onmessage?.({ data: { id: this.requests.at(-1)?.id ?? -1, type: 'done', result } });
  }
}

const found: ScanResult = {
  ok: true,
  ms: 1,
  codes: [],
  scan: { level: 'safe', score: 0, findings: [], headlineRuleId: null },
};
const image = () =>
  ({ data: new Uint8ClampedArray(4), width: 1, height: 1, colorSpace: 'srgb' }) as ImageData;

let workers: FakeWorker[];
const worker = (index: number) => {
  const item = workers[index];
  if (!item) throw new Error(`Worker ${String(index)} was not started`);
  return item;
};
const client = (load?: () => Promise<{ ok: true; image: ImageData }>) =>
  createDecoderClient({
    startWorker: () => {
      workers.push(new FakeWorker());
      return workers.at(-1) as unknown as Worker;
    },
    ...(load ? { load } : {}),
  });

beforeEach(() => {
  workers = [];
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('decoder client', () => {
  it('starts one worker, with the first image, and uses it again', async () => {
    const decoder = client();
    expect(workers).toHaveLength(0);
    for (let i = 0; i < 2; i++) {
      const result = decoder.decodeImageData(image());
      worker(0).started();
      worker(0).done();
      expect(await result).toEqual(found);
    }
    expect(workers).toHaveLength(1);
  });

  it('stops a decode that takes too long and starts again with a new worker', async () => {
    const decoder = client();
    const stuck = decoder.decodeImageData(image());
    worker(0).started();
    await vi.advanceTimersByTimeAsync(7_999);
    expect(worker(0).terminated).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await stuck).toEqual({ ok: false, error: 'timeout' });
    expect(worker(0).terminated).toBe(true);

    const next = decoder.decodeImageData(image());
    worker(1).done();
    expect(await next).toEqual(found);
  });

  it('gives a slow connection more time to load the decoder', async () => {
    const result = client().decodeImageData(image());
    await vi.advanceTimersByTimeAsync(20_000);
    worker(0).started();
    worker(0).done();
    expect(await result).toEqual(found);
  });

  it('cancels the old image when a new one arrives', async () => {
    const decoder = client();
    const old = decoder.decodeImageData(image());
    const next = decoder.decodeImageData(image());
    expect(await old).toEqual({ ok: false, error: 'cancelled' });
    expect(worker(0).terminated).toBe(true);
    worker(1).done();
    expect(await next).toEqual(found);
  });

  it('cancels an image that is still loading', async () => {
    const decoder = client(() => Promise.resolve({ ok: true, image: image() }));
    const old = decoder.decodeFile(new Blob());
    const next = decoder.decodeFile(new Blob());
    expect(await old).toEqual({ ok: false, error: 'cancelled' });
    await vi.waitFor(() => {
      expect(workers).toHaveLength(1);
    });
    worker(0).done();
    expect(await next).toEqual(found);
  });

  it('reports a worker that crashes', async () => {
    const result = client().decodeImageData(image());
    worker(0).onerror?.();
    expect(await result).toEqual({ ok: false, error: 'decoder-failed' });
    expect(worker(0).terminated).toBe(true);
  });

  it('stops the worker when it is not used, so no photo stays in memory', async () => {
    const result = client().decodeImageData(image());
    worker(0).done();
    await result;
    expect(worker(0).terminated).toBe(false);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(worker(0).terminated).toBe(true);
  });
});

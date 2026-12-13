import { prepareZXingModule } from 'zxing-wasm/reader';
// By default the library loads this file from a CDN. Ours comes from our own site.
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';
import { decodeImage } from '../core/decode/decode.ts';
import { reportScan } from '../core/report.ts';
import type { DecodeRequest, DecodeResponse } from './messages.ts';

const loading = prepareZXingModule({
  overrides: { locateFile: () => wasmUrl },
  fireImmediately: true,
});
// The error is handled below, when there is a request to answer.
loading.catch(() => undefined);

const reply = (response: DecodeResponse) => {
  postMessage(response);
};

addEventListener('message', (event: MessageEvent<DecodeRequest>) => {
  const { id, image } = event.data;
  void (async () => {
    try {
      await loading;
    } catch {
      reply({ id, type: 'done', result: { ok: false, error: 'decoder-failed' } });
      return;
    }
    reply({ id, type: 'started' });
    const result = await decodeImage(image, () => performance.now());
    // The analysis runs here too. So its code and its lists are not part of the first page load.
    reply({
      id,
      type: 'done',
      result: result.ok ? { ok: true, ms: result.ms, ...reportScan(result.codes) } : result,
    });
  })();
});

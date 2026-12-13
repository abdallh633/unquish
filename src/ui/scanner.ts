import type { DecodeResult } from '../core/decode/types.ts';
import { createDecoderClient } from './decoder-client.ts';
import { codeList, ERROR_MESSAGES, foundMessage, NOT_FOUND_MESSAGE } from './result-view.ts';

type State = 'empty' | 'busy' | 'found' | 'error';

function find<T extends Element>(selector: string, type: new () => T): T {
  const element = document.querySelector(selector);
  if (!(element instanceof type)) throw new Error(`The page has no ${selector}`);
  return element;
}

const hasFiles = (transfer: DataTransfer | null) => transfer?.types.includes('Files') ?? false;

/** Connects the upload button, drag and drop, and paste to the decoder and the result. */
export function initScanner(): void {
  const page = find('.page', HTMLElement);
  const dropZone = find('#drop-zone', HTMLButtonElement);
  const uploadButton = find('#upload', HTMLButtonElement);
  const input = find('#file-input', HTMLInputElement);
  const result = find('.result', HTMLElement);
  const status = find('#status', HTMLElement);
  const codes = find('#codes', HTMLElement);
  const decoder = createDecoderClient();

  const setState = (state: State, message: string, ...content: Node[]) => {
    page.dataset.state = state;
    result.setAttribute('aria-busy', String(state === 'busy'));
    status.textContent = message;
    codes.replaceChildren(...content);
  };

  const show = (decoded: DecodeResult, moreFiles: boolean) => {
    if (!decoded.ok) {
      // A newer photo is on its way and will show its own result.
      if (decoded.error === 'cancelled') return;
      setState('error', ERROR_MESSAGES[decoded.error]);
    } else if (decoded.codes.length === 0) {
      setState('error', NOT_FOUND_MESSAGE);
    } else {
      const extra = moreFiles ? '. We only checked the first photo.' : '';
      setState('found', foundMessage(decoded.codes.length) + extra, codeList(decoded.codes));
    }
    // On phones the result is below the buttons.
    result.scrollIntoView({ block: 'nearest' });
  };

  const check = async (files: FileList | null | undefined) => {
    const file = files?.[0];
    if (!file) return;
    const moreFiles = files.length > 1;
    setState('busy', 'Reading the photo…');
    show(await decoder.decodeFile(file), moreFiles);
  };

  for (const button of [dropZone, uploadButton]) {
    button.disabled = false;
    button.addEventListener('click', () => {
      input.click();
    });
  }
  input.addEventListener('change', () => {
    void check(input.files);
    // So that choosing the same photo again also works.
    input.value = '';
  });

  // On the whole window: a file or link dropped next to the zone would replace this page.
  window.addEventListener('dragover', (event) => {
    event.preventDefault();
    const files = hasFiles(event.dataTransfer);
    if (event.dataTransfer) event.dataTransfer.dropEffect = files ? 'copy' : 'none';
    dropZone.toggleAttribute('data-dragging', files);
  });
  window.addEventListener('dragleave', (event) => {
    // No related target: the pointer left the window.
    if (!event.relatedTarget) dropZone.removeAttribute('data-dragging');
  });
  window.addEventListener('drop', (event) => {
    event.preventDefault();
    dropZone.removeAttribute('data-dragging');
    void check(event.dataTransfer?.files);
  });

  document.addEventListener('paste', (event) => {
    if (event.clipboardData?.files.length) void check(event.clipboardData.files);
    else setState('error', 'There is no image to paste. Copy a photo or a screenshot first.');
  });
}

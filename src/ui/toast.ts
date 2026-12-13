const VISIBLE_MS = 2500;
let timer: ReturnType<typeof setTimeout> | undefined;

/** A short message at the bottom of the screen. Screen readers read it too. */
export function showToast(message: string): void {
  const toast = document.querySelector<HTMLElement>('#toast');
  if (!toast) return;
  clearTimeout(timer);
  toast.textContent = message;
  toast.dataset.visible = '';
  timer = setTimeout(() => {
    delete toast.dataset.visible;
    toast.textContent = '';
  }, VISIBLE_MS);
}

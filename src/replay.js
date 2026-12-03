const INTERACTIVE =
  'a, button, input, textarea, select, label, audio, video, img, [role="button"], [contenteditable]';

/**
 * Is this click on blank space inside the card area (#qa_box)?
 * Interactive elements, images and text selections do not count.
 * @param {Document} doc
 * @param {EventTarget | null} target
 */
export function isBlankCardClick(doc, target) {
  const el = /** @type {Element | null} */ (target);
  if (!el || typeof el.closest !== 'function') return false;
  if (!el.closest('#qa_box') || el.closest(INTERACTIVE)) return false;
  const selection = doc.defaultView?.getSelection?.();
  return !selection || selection.toString() === '';
}

/**
 * Replay every audio on the card, in order, on a click on blank card space or
 * on the numeric keypad's 0 (independent of DOM focus).
 * @param {Document} doc
 * @param {{ playAll: (audios: Iterable<HTMLAudioElement>) => void }} autoplay
 */
export function createReplayController(doc, autoplay) {
  function replay() {
    autoplay.playAll(doc.querySelectorAll('#qa audio'));
  }

  /** @param {MouseEvent} e */
  function onClick(e) {
    if (e.button !== 0 || !isBlankCardClick(doc, e.target)) return;
    replay();
  }

  /** @param {KeyboardEvent} e */
  function onKeyDown(e) {
    if (e.code !== 'Numpad0' || e.ctrlKey || e.altKey || e.metaKey) return;
    const el = /** @type {HTMLElement | null} */ (e.target);
    if (el && (el.closest?.('input, textarea, select, [contenteditable]') || el.isContentEditable)) return;
    e.preventDefault();
    if (e.repeat) return;
    replay();
  }

  /** @param {Window} target */
  function attach(target = /** @type {Window} */ (doc.defaultView)) {
    target.addEventListener('keydown', /** @type {EventListener} */ (onKeyDown), true);
    doc.addEventListener('click', /** @type {EventListener} */ (onClick));
  }

  /** @param {Window} target */
  function detach(target = /** @type {Window} */ (doc.defaultView)) {
    target.removeEventListener('keydown', /** @type {EventListener} */ (onKeyDown), true);
    doc.removeEventListener('click', /** @type {EventListener} */ (onClick));
  }

  return { attach, detach, onClick, onKeyDown, replay };
}

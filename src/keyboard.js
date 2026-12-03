export const SELECTED_CLASS = 'baw-selected';
export const DEFAULT_RATING_INDEX = 2; // Good

const RATING_COUNT = 4; // Again / Hard / Good / Easy

/**
 * @param {EventTarget | null} target
 * @returns {boolean}
 */
function isEditable(target) {
  const el = /** @type {HTMLElement | null} */ (target);
  if (!el || !el.tagName) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable) return true;
  const attr = el.getAttribute && el.getAttribute('contenteditable');
  return attr !== null && attr !== undefined && attr !== 'false';
}

/**
 * Keyboard control for the study page, independent of DOM focus.
 *
 * - Space always acts on the highlighted button: "Show Answer" on the question
 *   side, the selected rating (default "Good") on the answer side.
 * - Left / Right move the selection on the answer side (no wrap-around).
 * - The selection returns to "Good" whenever a new answer side appears.
 *
 * @param {Document} doc
 */
export function createKeyboardController(doc) {
  let selectedIndex = DEFAULT_RATING_INDEX;
  /** @type {'none' | 'question' | 'answer'} */
  let mode = 'none';

  /** @returns {HTMLButtonElement[]} */
  function getButtons() {
    return Array.from(doc.querySelectorAll('#ansarea button'));
  }

  /**
   * Re-read the page, reset the selection on a new round and repaint the highlight.
   * Safe to call repeatedly (idempotent for an unchanged page).
   */
  function sync() {
    const buttons = getButtons();
    /** @type {'none' | 'question' | 'answer'} */
    let next = 'none';
    if (buttons.length === RATING_COUNT) next = 'answer';
    else if (buttons.length === 1) next = 'question';

    if (next !== 'answer' || mode !== 'answer') {
      selectedIndex = DEFAULT_RATING_INDEX;
    }
    mode = next;

    const active = next === 'answer' ? selectedIndex : next === 'question' ? 0 : -1;
    buttons.forEach((button, i) => {
      button.classList.toggle(SELECTED_CLASS, i === active);
    });
  }

  /** @returns {HTMLButtonElement | null} */
  function currentButton() {
    const buttons = getButtons();
    if (mode === 'answer') return buttons[selectedIndex] ?? null;
    if (mode === 'question') return buttons[0] ?? null;
    return null;
  }

  /** @param {KeyboardEvent} e */
  function shouldIgnore(e) {
    return e.ctrlKey || e.altKey || e.metaKey || isEditable(e.target);
  }

  /** @param {KeyboardEvent} e */
  function isSpace(e) {
    return e.key === ' ' || e.code === 'Space';
  }

  /** @param {KeyboardEvent} e */
  function onKeyDown(e) {
    if (shouldIgnore(e)) return;
    const space = isSpace(e);
    const left = e.key === 'ArrowLeft';
    const right = e.key === 'ArrowRight';
    if (!space && !left && !right) return;

    sync();
    if (mode === 'none') return;

    if (space) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return; // holding the key must not skip through cards
      currentButton()?.click();
      return;
    }

    if (mode !== 'answer') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const delta = left ? -1 : 1;
    selectedIndex = Math.min(RATING_COUNT - 1, Math.max(0, selectedIndex + delta));
    sync();
  }

  /**
   * Browsers fire the native click of a focused button on Space keyup, so the
   * keyup must be swallowed too or the button would be activated twice.
   * @param {KeyboardEvent} e
   */
  function onKeyUp(e) {
    if (shouldIgnore(e) || !isSpace(e)) return;
    if (getButtons().length === 0) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  /**
   * Focus on a native <audio>/<video> control makes Chrome keep Space and the
   * arrow keys for the media controls, so our handler never sees them. Drop
   * that focus right after it lands (playback is unaffected).
   * @param {FocusEvent} e
   */
  function onFocusIn(e) {
    const el = /** @type {HTMLElement | null} */ (e.target);
    if (!el || typeof el.matches !== 'function' || !el.matches('audio, video')) return;
    setTimeout(() => {
      if (doc.activeElement === el) el.blur();
    }, 0);
  }

  /** @param {Window | Document} [target] */
  function attach(target = doc.defaultView ?? doc) {
    target.addEventListener('keydown', /** @type {EventListener} */ (onKeyDown), true);
    target.addEventListener('keyup', /** @type {EventListener} */ (onKeyUp), true);
    target.addEventListener('focusin', /** @type {EventListener} */ (onFocusIn), true);
  }

  /** @param {Window | Document} [target] */
  function detach(target = doc.defaultView ?? doc) {
    target.removeEventListener('keydown', /** @type {EventListener} */ (onKeyDown), true);
    target.removeEventListener('keyup', /** @type {EventListener} */ (onKeyUp), true);
    target.removeEventListener('focusin', /** @type {EventListener} */ (onFocusIn), true);
  }

  return {
    sync,
    attach,
    detach,
    onKeyDown,
    onKeyUp,
    getSelectedIndex: () => selectedIndex,
    getMode: () => mode,
  };
}

/**
 * Apply the saved playback speed to every <audio> and let ArrowUp / ArrowDown
 * change it (independent of DOM focus).
 * @param {Document} doc
 * @param {{ getSpeed: () => number, stepSpeed: (d: number) => void }} settings
 */
export function createSpeedController(doc, settings) {
  /** Set both rates: a new `src` resets playbackRate to defaultPlaybackRate. */
  function apply() {
    const rate = settings.getSpeed();
    for (const audio of doc.querySelectorAll('audio')) {
      if (audio.defaultPlaybackRate !== rate) audio.defaultPlaybackRate = rate;
      if (audio.playbackRate !== rate) audio.playbackRate = rate;
    }
  }

  /** `play` does not bubble, so listen in the capture phase. */
  function onPlay(e) {
    const el = /** @type {HTMLMediaElement | null} */ (e.target);
    if (!el || el.tagName !== 'AUDIO') return;
    const rate = settings.getSpeed();
    if (el.playbackRate !== rate) el.playbackRate = rate;
  }

  /** @param {KeyboardEvent} e */
  function onKeyDown(e) {
    const up = e.key === 'ArrowUp';
    const down = e.key === 'ArrowDown';
    if (!up && !down) return;
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const el = /** @type {HTMLElement | null} */ (e.target);
    if (el && (el.closest?.('input, textarea, select, [contenteditable]') || el.isContentEditable)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    settings.stepSpeed(up ? 1 : -1);
  }

  /** @param {Window} target */
  function attach(target = /** @type {Window} */ (doc.defaultView)) {
    target.addEventListener('keydown', /** @type {EventListener} */ (onKeyDown), true);
    doc.addEventListener('play', onPlay, true);
  }

  /** @param {Window} target */
  function detach(target = /** @type {Window} */ (doc.defaultView)) {
    target.removeEventListener('keydown', /** @type {EventListener} */ (onKeyDown), true);
    doc.removeEventListener('play', onPlay, true);
  }

  return { apply, attach, detach, onKeyDown };
}

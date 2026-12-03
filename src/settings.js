const KEY = 'baw-layout-enabled';

/**
 * Persisted user settings. Prefers GM_getValue/GM_setValue (survives across
 * origins and browser restarts); falls back to localStorage.
 * @param {Window & typeof globalThis & {
 *   GM_getValue?: (k: string, d?: unknown) => unknown,
 *   GM_setValue?: (k: string, v: unknown) => void,
 * }} win
 */
export function createSettings(win) {
  /** @type {Set<(enabled: boolean) => void>} */
  const listeners = new Set();

  function read() {
    try {
      if (typeof win.GM_getValue === 'function') {
        return win.GM_getValue(KEY, true) !== false;
      }
      return win.localStorage?.getItem(KEY) !== '0';
    } catch {
      return true;
    }
  }

  let layoutEnabled = read();

  function setLayoutEnabled(value) {
    layoutEnabled = Boolean(value);
    try {
      if (typeof win.GM_setValue === 'function') win.GM_setValue(KEY, layoutEnabled);
      else win.localStorage?.setItem(KEY, layoutEnabled ? '1' : '0');
    } catch {
      /* storage unavailable: keep the in-memory value */
    }
    for (const fn of listeners) fn(layoutEnabled);
  }

  return {
    isLayoutEnabled: () => layoutEnabled,
    setLayoutEnabled,
    toggle: () => setLayoutEnabled(!layoutEnabled),
    /** @param {(enabled: boolean) => void} fn */
    onChange(fn) {
      listeners.add(fn);
    },
  };
}

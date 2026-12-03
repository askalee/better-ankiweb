const LAYOUT_KEY = 'baw-layout-enabled';
const SPEED_KEY = 'baw-speed';

export const SPEED_MIN = 0.5;
export const SPEED_MAX = 2;
export const SPEED_STEP = 0.25;

/**
 * Clamp to [SPEED_MIN, SPEED_MAX] and snap to the nearest SPEED_STEP.
 * Anything that is not a finite number becomes 1.
 * @param {unknown} value
 */
export function clampSpeed(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 1;
  const snapped = Math.round(n / SPEED_STEP) * SPEED_STEP;
  return Math.min(SPEED_MAX, Math.max(SPEED_MIN, snapped));
}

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
  const layoutListeners = new Set();
  /** @type {Set<(speed: number) => void>} */
  const speedListeners = new Set();

  /** @returns {string | null} */
  function readRaw(key) {
    try {
      if (typeof win.GM_getValue === 'function') {
        const v = win.GM_getValue(key, null);
        return v === null || v === undefined ? null : String(v);
      }
      return win.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  function writeRaw(key, value) {
    try {
      if (typeof win.GM_setValue === 'function') win.GM_setValue(key, value);
      else win.localStorage?.setItem(key, String(value));
    } catch {
      /* storage unavailable: keep the in-memory value */
    }
  }

  const rawLayout = readRaw(LAYOUT_KEY);
  let layoutEnabled = rawLayout !== 'false' && rawLayout !== '0';
  const rawSpeed = readRaw(SPEED_KEY);
  let speed = rawSpeed === null ? 1 : clampSpeed(rawSpeed);

  function setLayoutEnabled(value) {
    layoutEnabled = Boolean(value);
    writeRaw(LAYOUT_KEY, layoutEnabled);
    for (const fn of layoutListeners) fn(layoutEnabled);
  }

  /** @param {number} value */
  function setSpeed(value) {
    const next = clampSpeed(value);
    if (next === speed) return;
    speed = next;
    writeRaw(SPEED_KEY, speed);
    for (const fn of speedListeners) fn(speed);
  }

  return {
    isLayoutEnabled: () => layoutEnabled,
    setLayoutEnabled,
    toggle: () => setLayoutEnabled(!layoutEnabled),
    /** @param {(enabled: boolean) => void} fn */
    onChange(fn) {
      layoutListeners.add(fn);
    },
    getSpeed: () => speed,
    setSpeed,
    /** @param {number} direction +1 faster, -1 slower */
    stepSpeed: (direction) => setSpeed(speed + direction * SPEED_STEP),
    /** @param {(speed: number) => void} fn */
    onSpeedChange(fn) {
      speedListeners.add(fn);
    },
  };
}

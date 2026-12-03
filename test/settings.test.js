import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSettings } from '../src/settings.js';

describe('createSettings (localStorage)', () => {
  beforeEach(() => localStorage.clear());

  it('defaults to enabled', () => {
    expect(createSettings(window).isLayoutEnabled()).toBe(true);
  });

  it('persists a change across instances and notifies listeners', () => {
    const s = createSettings(window);
    const fn = vi.fn();
    s.onChange(fn);
    s.toggle();
    expect(fn).toHaveBeenCalledWith(false);
    expect(createSettings(window).isLayoutEnabled()).toBe(false);
    s.setLayoutEnabled(true);
    expect(createSettings(window).isLayoutEnabled()).toBe(true);
  });
});

describe('createSettings (GM storage)', () => {
  it('prefers GM_getValue/GM_setValue', () => {
    const store = {};
    const win = {
      GM_getValue: (k, d) => (k in store ? store[k] : d),
      GM_setValue: (k, v) => (store[k] = v),
    };
    expect(createSettings(win).isLayoutEnabled()).toBe(true);
    createSettings(win).setLayoutEnabled(false);
    expect(createSettings(win).isLayoutEnabled()).toBe(false);
  });
});

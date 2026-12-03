import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clampSpeed, createSettings } from '../src/settings.js';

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

describe('playback speed', () => {
  beforeEach(() => localStorage.clear());

  it('defaults to 1x', () => {
    expect(createSettings(window).getSpeed()).toBe(1);
  });

  it('steps by 0.25 and stops at 0.5 and 2', () => {
    const s = createSettings(window);
    s.stepSpeed(1);
    expect(s.getSpeed()).toBe(1.25);
    for (let i = 0; i < 10; i++) s.stepSpeed(1);
    expect(s.getSpeed()).toBe(2);
    for (let i = 0; i < 10; i++) s.stepSpeed(-1);
    expect(s.getSpeed()).toBe(0.5);
  });

  it('clamps, snaps and rejects junk', () => {
    expect(clampSpeed(9)).toBe(2);
    expect(clampSpeed(0)).toBe(0.5);
    expect(clampSpeed(1.1)).toBe(1.0);
    expect(clampSpeed(1.2)).toBe(1.25);
    expect(clampSpeed('abc')).toBe(1);
    expect(clampSpeed(NaN)).toBe(1);
  });

  it('persists (localStorage and GM) and ignores a corrupted stored value', () => {
    createSettings(window).setSpeed(1.5);
    expect(createSettings(window).getSpeed()).toBe(1.5);

    const store = {};
    const win = {
      GM_getValue: (k, d) => (k in store ? store[k] : d),
      GM_setValue: (k, v) => (store[k] = v),
    };
    createSettings(win).setSpeed(0.75);
    expect(createSettings(win).getSpeed()).toBe(0.75);

    localStorage.setItem('baw-speed', 'oops');
    expect(createSettings(window).getSpeed()).toBe(1);
  });

  it('notifies speed listeners only on a real change, and not layout listeners', () => {
    const s = createSettings(window);
    const onSpeed = vi.fn();
    const onLayout = vi.fn();
    s.onSpeedChange(onSpeed);
    s.onChange(onLayout);
    s.setSpeed(1); // unchanged
    s.stepSpeed(1);
    expect(onSpeed).toHaveBeenCalledTimes(1);
    expect(onSpeed).toHaveBeenCalledWith(1.25);
    expect(onLayout).not.toHaveBeenCalled();
  });

  it('keeps reading a layout flag saved by the previous format', () => {
    localStorage.setItem('baw-layout-enabled', '0');
    expect(createSettings(window).isLayoutEnabled()).toBe(false);
  });
});

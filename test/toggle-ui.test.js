import { beforeEach, describe, expect, it } from 'vitest';
import { createSettings } from '../src/settings.js';
import { createToggleUi, LAYOUT_CLASS, TOGGLE_ID } from '../src/toggle-ui.js';

describe('createToggleUi', () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = '';
    document.documentElement.classList.remove(LAYOUT_CLASS);
  });

  it('adds the layout class and one button, without duplicating', () => {
    const ui = createToggleUi(document, createSettings(window));
    ui.ensure();
    ui.ensure();
    expect(document.documentElement.classList.contains(LAYOUT_CLASS)).toBe(true);
    expect(document.querySelectorAll(`#${TOGGLE_ID}`).length).toBe(1);
    expect(document.getElementById(TOGGLE_ID).textContent).toBe('版面：開');
  });

  it('clicking toggles the setting; ensure() then syncs class and label', () => {
    const settings = createSettings(window);
    const ui = createToggleUi(document, settings);
    const btn = ui.ensure();
    btn.click();
    expect(settings.isLayoutEnabled()).toBe(false);
    ui.ensure();
    expect(document.documentElement.classList.contains(LAYOUT_CLASS)).toBe(false);
    expect(btn.textContent).toBe('版面：關');
    expect(btn.getAttribute('aria-pressed')).toBe('false');
  });
});

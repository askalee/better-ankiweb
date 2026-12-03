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

describe('speed controls in the panel', () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = '';
  });

  it('shows the speed and the − / ＋ buttons change it', () => {
    const settings = createSettings(window);
    const ui = createToggleUi(document, settings);
    ui.ensure();
    const label = () => document.getElementById('baw-speed-label').textContent;
    expect(label()).toBe('速度 1.0x');

    const [minus, plus] = [...document.querySelectorAll('#baw-panel button')].filter((b) => b.id === '');
    plus.click();
    ui.ensure();
    expect(settings.getSpeed()).toBe(1.25);
    expect(label()).toBe('速度 1.25x');
    minus.click();
    minus.click();
    ui.ensure();
    expect(label()).toBe('速度 0.75x');
  });

  it('keeps a single panel and a single layout toggle', () => {
    const ui = createToggleUi(document, createSettings(window));
    ui.ensure();
    ui.ensure();
    expect(document.querySelectorAll('#baw-panel').length).toBe(1);
    expect(document.querySelectorAll('#baw-layout-toggle').length).toBe(1);
  });
});

describe('help button', () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = '';
  });

  it('is absent without onHelp', () => {
    createToggleUi(document, createSettings(window)).ensure();
    expect(document.getElementById('baw-help-toggle')).toBeNull();
  });

  it('calls onHelp on click and mirrors aria-expanded', () => {
    let open = false;
    const ui = createToggleUi(document, createSettings(window), {
      onHelp: () => (open = !open),
      isHelpOpen: () => open,
    });
    ui.ensure();
    const btn = document.getElementById('baw-help-toggle');
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    btn.click();
    ui.ensure();
    expect(open).toBe(true);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
  });
});

describe('localized panel', () => {
  it('uses the supplied translator', async () => {
    const { createTranslator } = await import('../src/i18n.js');
    localStorage.clear();
    document.body.innerHTML = '';
    createToggleUi(document, createSettings(window), { t: createTranslator('en') }).ensure();
    expect(document.getElementById('baw-layout-toggle').textContent).toBe('Layout: On');
    expect(document.getElementById('baw-speed-label').textContent).toBe('Speed 1.0x');
  });
});

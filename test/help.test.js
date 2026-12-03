import { beforeEach, describe, expect, it } from 'vitest';
import { createHelp, HELP_ID } from '../src/help.js';

const key = (k, init = {}) => new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });

describe('createHelp', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('is hidden by default and ensure() does not duplicate it', () => {
    const help = createHelp(document);
    help.ensure();
    help.ensure();
    expect(document.querySelectorAll(`#${HELP_ID}`).length).toBe(1);
    expect(help.isOpen()).toBe(false);
  });

  it('toggle shows and hides, and notifies', () => {
    let n = 0;
    const help = createHelp(document, () => n++);
    help.toggle();
    expect(help.isOpen()).toBe(true);
    help.toggle();
    expect(help.isOpen()).toBe(false);
    expect(n).toBe(2);
  });

  it('lists every operation', () => {
    const help = createHelp(document);
    const text = help.ensure().textContent;
    for (const s of ['空白鍵', '← / →', '↑ / ↓', '數字鍵盤 0', '點擊卡片空白處']) expect(text).toContain(s);
  });

  it('? toggles; Esc only closes (and is only swallowed) while open', () => {
    const help = createHelp(document);
    help.attach(window);
    const q = key('?');
    window.dispatchEvent(q);
    expect(help.isOpen()).toBe(true);
    expect(q.defaultPrevented).toBe(true);
    const esc = key('Escape');
    window.dispatchEvent(esc);
    expect(help.isOpen()).toBe(false);
    expect(esc.defaultPrevented).toBe(true);
    const esc2 = key('Escape');
    window.dispatchEvent(esc2);
    expect(esc2.defaultPrevented).toBe(false);
    help.detach(window);
  });

  it('ignores modifiers and editable targets; detach stops it', () => {
    const help = createHelp(document);
    help.attach(window);
    window.dispatchEvent(key('?', { ctrlKey: true }));
    document.body.innerHTML = '<input id="i">';
    document.getElementById('i').dispatchEvent(key('?'));
    expect(help.isOpen()).toBe(false);
    help.detach(window);
    window.dispatchEvent(key('?'));
    expect(help.isOpen()).toBe(false);
  });
});

describe('close button', () => {
  it('× hides the card', () => {
    document.body.innerHTML = '';
    const help = createHelp(document);
    help.toggle();
    document.getElementById('baw-help-close').click();
    expect(help.isOpen()).toBe(false);
  });
});

describe('localized help', () => {
  it('renders in English and Japanese', async () => {
    const { createTranslator } = await import('../src/i18n.js');
    document.body.innerHTML = '';
    expect(createHelp(document, undefined, createTranslator('en')).ensure().textContent).toContain('Numpad 0');
    document.body.innerHTML = '';
    expect(createHelp(document, undefined, createTranslator('ja')).ensure().textContent).toContain('テンキー 0');
  });
});

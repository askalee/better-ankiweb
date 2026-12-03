import { describe, expect, it, vi } from 'vitest';
import { CSS, injectStyle } from '../src/css.js';

describe('injectStyle', () => {
  it('prefers GM_addStyle when available', () => {
    const GM_addStyle = vi.fn();
    const root = { GM_addStyle, document };
    expect(injectStyle(root)).toBe('gm');
    expect(GM_addStyle).toHaveBeenCalledWith(CSS);
  });

  it('appends a <style> element when GM_addStyle is missing', () => {
    document.documentElement.querySelectorAll('style').forEach((n) => n.remove());
    expect(injectStyle({ document })).toBe('style');
    const style = document.documentElement.querySelector('style');
    expect(style?.textContent).toContain('#qa_box');
  });
});

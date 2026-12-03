import { describe, expect, it, vi } from 'vitest';
import { CSS, injectStyle } from '../src/css.js';

describe('animation CSS', () => {
  it('only plays animations when the user has not asked for reduced motion', () => {
    const start = CSS.indexOf('@media (prefers-reduced-motion: no-preference)');
    expect(start).toBeGreaterThan(-1);
    expect(CSS.indexOf('animation:')).toBeGreaterThan(start);
  });

  it('animates only transform and opacity', () => {
    const keyframes = CSS.match(/@keyframes baw-[\w-]+ \{[\s\S]*?\n    \}/g) ?? [];
    expect(keyframes.length).toBe(3);
    for (const block of keyframes) {
      const props = [...block.matchAll(/([a-z-]+):/g)].map((m) => m[1]);
      for (const prop of props) {
        expect(['opacity', 'transform']).toContain(prop);
      }
    }
  });
});

describe('layout switch CSS', () => {
  it('scopes every layout rule under html.baw-layout', () => {
    const css = CSS.replace(/@keyframes[\s\S]*?\n    \}\n/g, '');
    const selectors = [...css.matchAll(/^\s*([^\s@/*}][^{}]*)\{/gm)].map((m) => m[1].trim());
    const own = selectors.flatMap((s) => s.split(',').map((x) => x.trim()));
    for (const sel of own) {
      if (sel.startsWith('#ansarea button.baw-selected')) continue; // keyboard highlight stays global
      expect(sel.startsWith('html.baw-layout')).toBe(true);
    }
    expect(own.length).toBeGreaterThan(10);
  });
});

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

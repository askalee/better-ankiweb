export const HELP_ID = 'baw-help';
export const HELP_CLOSE_ID = 'baw-help-close';

import { defaultT } from './i18n.js';

/** Row ids; labels come from the `key.*` / `desc.*` messages. */
export const HELP_ITEMS = ['space', 'arrows', 'updown', 'numpad0', 'clickBlank', 'question', 'esc'];

/**
 * Hidden-by-default floating help card.
 * @param {Document} doc
 * @param {() => void} [onChange] called after the card is shown or hidden
 * @param {(key: string) => string} [t]
 */
export function createHelp(doc, onChange = () => {}, t = defaultT) {
  /** @returns {HTMLElement | null} */
  function card() {
    return doc.getElementById(HELP_ID);
  }

  function build() {
    const el = doc.createElement('div');
    el.id = HELP_ID;
    el.hidden = true;
    el.style.cssText =
      'position:fixed;right:8px;bottom:44px;z-index:2147483647;padding:8px 12px;' +
      'font:13px/1.7 sans-serif;color:#111;background:#fff;' +
      'border:1px solid #999;border-radius:6px;box-shadow:0 2px 8px rgba(0,0,0,.2);';
    const head = doc.createElement('div');
    head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;';
    const title = doc.createElement('span');
    title.textContent = t('helpHeading');
    title.style.cssText = 'font-weight:bold;color:#111;';
    const close = doc.createElement('button');
    close.id = HELP_CLOSE_ID;
    close.type = 'button';
    close.textContent = '\u00d7';
    close.title = t('helpClose');
    close.setAttribute('aria-label', t('helpCloseAria'));
    close.style.cssText =
      'margin-left:16px;padding:0 8px;font:18px/1.4 sans-serif;color:#111;background:transparent;' +
      'border:1px solid transparent;border-radius:4px;cursor:pointer;';
    close.addEventListener('click', () => {
      hide();
      close.blur(); // keep Space from re-activating this button
    });
    head.append(title, close);
    el.appendChild(head);
    const grid = doc.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:max-content auto;gap:4px 12px;align-items:center;';
    for (const id of HELP_ITEMS) {
      const k = doc.createElement('span');
      k.textContent = t(`key.${id}`);
      k.style.cssText =
        'padding:1px 8px;font:13px/1.6 monospace;color:#111;background:#e8e8e8;' +
        'border:1px solid #888;border-radius:4px;text-align:center;';
      const d = doc.createElement('span');
      d.textContent = t(`desc.${id}`);
      d.style.cssText = 'color:#111;';
      grid.append(k, d);
    }
    el.appendChild(grid);
    doc.body.appendChild(el);
    return el;
  }

  /** Make sure the (hidden) card exists. */
  function ensure() {
    if (!doc.body) return null;
    return card() ?? build();
  }

  function isOpen() {
    const el = card();
    return !!el && !el.hidden;
  }

  function toggle() {
    const el = ensure();
    if (el) el.hidden = !el.hidden;
    onChange();
  }

  function hide() {
    const el = card();
    if (el) el.hidden = true;
    onChange();
  }

  /** @param {KeyboardEvent} e */
  function onKeyDown(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const el = /** @type {HTMLElement | null} */ (e.target);
    if (el && (el.closest?.('input, textarea, select, [contenteditable]') || el.isContentEditable)) return;
    if (e.key === '?') {
      e.preventDefault();
      if (!e.repeat) toggle();
    } else if (e.key === 'Escape' && isOpen()) {
      e.preventDefault();
      hide();
    }
  }

  /** @param {Window} target */
  function attach(target = /** @type {Window} */ (doc.defaultView)) {
    target.addEventListener('keydown', /** @type {EventListener} */ (onKeyDown), true);
  }

  /** @param {Window} target */
  function detach(target = /** @type {Window} */ (doc.defaultView)) {
    target.removeEventListener('keydown', /** @type {EventListener} */ (onKeyDown), true);
  }

  return { ensure, toggle, hide, isOpen, onKeyDown, attach, detach };
}

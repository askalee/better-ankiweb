export const TOGGLE_ID = 'baw-layout-toggle';
export const LAYOUT_CLASS = 'baw-layout';

/**
 * Small fixed button that switches the layout changes on/off, and the
 * `baw-layout` class on <html> that all layout CSS hangs off.
 * @param {Document} doc
 * @param {{ isLayoutEnabled: () => boolean, toggle: () => void }} settings
 */
export function createToggleUi(doc, settings) {
  function render(btn) {
    const on = settings.isLayoutEnabled();
    const text = `版面：${on ? '開' : '關'}`;
    if (btn.textContent !== text) btn.textContent = text;
    btn.setAttribute('aria-pressed', String(on));
    btn.title = '切換版面變更（貼齊視窗、左右並排）';
  }

  /** Apply the class and make sure the button exists and is current. */
  function ensure() {
    doc.documentElement.classList.toggle(LAYOUT_CLASS, settings.isLayoutEnabled());
    if (!doc.body) return null;
    let btn = doc.getElementById(TOGGLE_ID);
    if (!btn) {
      btn = doc.createElement('button');
      btn.id = TOGGLE_ID;
      btn.type = 'button';
      btn.style.cssText =
        'position:fixed;right:8px;bottom:8px;z-index:2147483647;padding:2px 8px;' +
        'font:12px/1.6 sans-serif;border:1px solid #999;border-radius:4px;' +
        'background:rgba(255,255,255,.85);color:#333;opacity:.55;cursor:pointer;';
      btn.addEventListener('mouseenter', () => (btn.style.opacity = '1'));
      btn.addEventListener('mouseleave', () => (btn.style.opacity = '.55'));
      btn.addEventListener('click', () => {
        settings.toggle();
        btn.blur(); // keep Space from re-activating this button
      });
      doc.body.appendChild(btn);
    }
    render(btn);
    return btn;
  }

  return { ensure };
}

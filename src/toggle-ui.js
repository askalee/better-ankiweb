import { defaultT } from './i18n.js';

export const TOGGLE_ID = 'baw-layout-toggle';
export const PANEL_ID = 'baw-panel';
export const SPEED_LABEL_ID = 'baw-speed-label';
export const HELP_TOGGLE_ID = 'baw-help-toggle';
export const LAYOUT_CLASS = 'baw-layout';

const BUTTON_CSS =
  'padding:2px 8px;font:12px/1.6 sans-serif;border:1px solid #999;border-radius:4px;' +
  'background:rgba(255,255,255,.85);color:#333;cursor:pointer;';

/** @param {number} speed */
export function formatSpeed(speed) {
  return `${speed.toFixed(2).replace(/0$/, '')}x`;
}

/**
 * Small fixed panel (layout on/off, playback speed - / +), and the
 * `baw-layout` class on <html> that all layout CSS hangs off.
 * @param {Document} doc
 * @param {{
 *   isLayoutEnabled: () => boolean,
 *   toggle: () => void,
 *   getSpeed?: () => number,
 *   stepSpeed?: (d: number) => void,
 * }} settings
 * @param {{ onHelp?: () => void, isHelpOpen?: () => boolean, t?: (key: string, params?: Record<string, string | number>) => string }} [opts]
 */
export function createToggleUi(doc, settings, opts = {}) {
  const t = opts.t ?? defaultT;
  function makeButton(label, onClick, id) {
    const btn = doc.createElement('button');
    if (id) btn.id = id;
    btn.type = 'button';
    btn.textContent = label;
    btn.style.cssText = BUTTON_CSS;
    btn.addEventListener('click', () => {
      onClick();
      btn.blur(); // keep Space from re-activating this button
    });
    return btn;
  }

  function build() {
    const panel = doc.createElement('div');
    panel.id = PANEL_ID;
    panel.style.cssText =
      'position:fixed;right:8px;bottom:8px;z-index:2147483647;display:flex;gap:6px;' +
      'align-items:center;opacity:.55;font:12px/1.6 sans-serif;color:#333;';
    panel.addEventListener('mouseenter', () => (panel.style.opacity = '1'));
    panel.addEventListener('mouseleave', () => (panel.style.opacity = '.55'));

    panel.appendChild(makeButton('', () => settings.toggle(), TOGGLE_ID));

    if (settings.stepSpeed && settings.getSpeed) {
      const wrap = doc.createElement('span');
      wrap.style.cssText = 'display:inline-flex;gap:2px;align-items:center;';
      const label = doc.createElement('span');
      label.id = SPEED_LABEL_ID;
      label.style.cssText =
        'padding:2px 6px;border:1px solid #999;border-radius:4px;background:rgba(255,255,255,.85);';
      wrap.append(
        makeButton('\u2212', () => settings.stepSpeed(-1)),
        label,
        makeButton('\uff0b', () => settings.stepSpeed(1))
      );
      wrap.firstChild.title = t('slowerTitle');
      wrap.lastChild.title = t('fasterTitle');
      panel.appendChild(wrap);
    }
    if (opts.onHelp) {
      const help = makeButton('？', () => opts.onHelp(), HELP_TOGGLE_ID);
      help.title = t('helpTitle');
      panel.appendChild(help);
    }
    doc.body.appendChild(panel);
    return panel;
  }

  function render(panel) {
    const toggle = panel.querySelector(`#${TOGGLE_ID}`);
    const on = settings.isLayoutEnabled();
    const text = t(on ? 'layoutOn' : 'layoutOff');
    if (toggle.textContent !== text) toggle.textContent = text;
    toggle.setAttribute('aria-pressed', String(on));
    toggle.title = t('layoutTitle');

    const helpBtn = panel.querySelector(`#${HELP_TOGGLE_ID}`);
    if (helpBtn && opts.isHelpOpen) helpBtn.setAttribute('aria-expanded', String(opts.isHelpOpen()));

    const label = panel.querySelector(`#${SPEED_LABEL_ID}`);
    if (label && settings.getSpeed) {
      const speedText = t('speedLabel', { speed: formatSpeed(settings.getSpeed()) });
      if (label.textContent !== speedText) label.textContent = speedText;
    }
  }

  /** Apply the class and make sure the panel exists and is current. */
  function ensure() {
    doc.documentElement.classList.toggle(LAYOUT_CLASS, settings.isLayoutEnabled());
    if (!doc.body) return null;
    const panel = doc.getElementById(PANEL_ID) ?? build();
    render(panel);
    return doc.getElementById(TOGGLE_ID);
  }

  return { ensure };
}

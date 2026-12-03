import { injectStyle } from './css.js';
import { createAutoplayController } from './autoplay.js';
import { processCard } from './process-card.js';
import { bindQuizObserver } from './observer.js';
import { createKeyboardController } from './keyboard.js';
import { createAnimationController } from './animation.js';
import { createReplayController } from './replay.js';
import { createSpeedController } from './speed.js';
import { createHelp } from './help.js';
import { createSettings } from './settings.js';
import { createToggleUi } from './toggle-ui.js';

/**
 * Boot the AnkiWeb Study Fit to Viewport userscript.
 * @param {Window & typeof globalThis} [win=globalThis]
 */
export function boot(win = globalThis) {
  const doc = win.document;
  injectStyle(win);

  const autoplay = createAutoplayController();
  autoplay.attachClickRetry(doc);

  const keyboard = createKeyboardController(doc);
  keyboard.attach(win);

  const replay = createReplayController(doc, autoplay);
  replay.attach(win);

  const animation = createAnimationController(doc);

  const settings = createSettings(win);
  const speed = createSpeedController(doc, settings);
  speed.attach(win);
  const help = createHelp(doc, () => toggleUi.ensure());
  help.attach(win);
  const toggleUi = createToggleUi(doc, settings, {
    onHelp: () => help.toggle(),
    isHelpOpen: help.isOpen,
  });
  toggleUi.ensure(); // set <html> class early (run-at document-start) to avoid a layout flash

  /** @type {string | null} */
  let lastCardCounts = null;

  function runProcess() {
    help.ensure();
    toggleUi.ensure();
    speed.apply();
    keyboard.sync();
    const layout = settings.isLayoutEnabled();
    const result = processCard({
      layout,
      root: doc,
      lastCardCounts,
      onNewCardAudios: (word, sentence) => autoplay.autoplayCard(word, sentence),
    });
    lastCardCounts = result.lastCardCounts;
    animation.update({ enabled: layout });
  }

  const { start } = bindQuizObserver(doc, runProcess);

  // Apply immediately; the observer is not watching a class change on <html>.
  settings.onChange(() => runProcess());
  settings.onSpeedChange(() => runProcess()); // re-applies the rate and refreshes the panel
  if (typeof win.GM_registerMenuCommand === 'function') {
    win.GM_registerMenuCommand('切換版面變更 (Toggle layout)', () => settings.toggle());
    win.GM_registerMenuCommand('顯示／隱藏操作說明 (Help)', () => help.toggle());
    win.GM_registerMenuCommand('加快播放速度 (Faster)', () => settings.stepSpeed(1));
    win.GM_registerMenuCommand('放慢播放速度 (Slower)', () => settings.stepSpeed(-1));
    win.GM_registerMenuCommand('重設播放速度 (Reset speed)', () => settings.setSpeed(1));
  }


  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }

  return { runProcess, autoplay, keyboard, animation, settings, replay, speed, help };
}

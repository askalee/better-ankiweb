import { injectStyle } from './css.js';
import { createAutoplayController } from './autoplay.js';
import { processCard } from './process-card.js';
import { bindQuizObserver } from './observer.js';
import { createKeyboardController } from './keyboard.js';
import { createAnimationController } from './animation.js';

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

  const animation = createAnimationController(doc);

  /** @type {string | null} */
  let lastCardCounts = null;

  function runProcess() {
    keyboard.sync();
    const result = processCard({
      root: doc,
      lastCardCounts,
      onNewCardAudios: (word, sentence) => autoplay.autoplayCard(word, sentence),
    });
    lastCardCounts = result.lastCardCounts;
    animation.update();
  }

  const { start } = bindQuizObserver(doc, runProcess);

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }

  return { runProcess, autoplay, keyboard, animation };
}

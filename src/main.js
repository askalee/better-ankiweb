import { injectStyle } from './css.js';
import { createAutoplayController } from './autoplay.js';
import { processCard } from './process-card.js';
import { bindQuizObserver } from './observer.js';

/**
 * Boot the AnkiWeb Study Fit to Viewport userscript.
 * @param {Window & typeof globalThis} [win=globalThis]
 */
export function boot(win = globalThis) {
  const doc = win.document;
  injectStyle(win);

  const autoplay = createAutoplayController();
  autoplay.attachClickRetry(doc);

  /** @type {string | null} */
  let lastCardCounts = null;

  function runProcess() {
    const result = processCard({
      root: doc,
      lastCardCounts,
      onNewCardAudios: (word, sentence) => autoplay.autoplayCard(word, sentence),
    });
    lastCardCounts = result.lastCardCounts;
  }

  const { start } = bindQuizObserver(doc, runProcess);

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }

  return { runProcess, autoplay };
}

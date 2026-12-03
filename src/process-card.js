/**
 * Read AnkiWeb's top-right card counts ("reviewed + learning + new").
 * These numbers only change when grading advances to the next card,
 * not when showing the answer.
 * @param {ParentNode} root
 * @returns {string | null}
 */
export function readCardCounts(root) {
  const countsEl = root.querySelector('.float-end');
  return countsEl ? countsEl.textContent.trim() : null;
}

/**
 * Decide whether the card counts indicate a newly shown card.
 * @param {string | null} counts
 * @param {string | null} lastCardCounts
 * @returns {{ isNewCard: boolean, nextLastCardCounts: string | null }}
 */
export function detectNewCard(counts, lastCardCounts) {
  const isNewCard = counts !== null && counts !== lastCardCounts;
  return {
    isNewCard,
    nextLastCardCounts: counts !== null ? counts : lastCardCounts,
  };
}

/**
 * Move everything under #qa except the pinned image into .rwd-text-col
 * so flex can lay out image | text side by side.
 * Nodes already inside the text column are left alone; no DOM write when
 * the order is already correct (avoids MutationObserver loops).
 * @param {Element} qa
 * @returns {boolean} Whether the DOM actually changed
 */
export function reorganizeQaLayout(qa) {
  let wrapper = qa.querySelector(':scope > .rwd-text-col');
  if (!wrapper) {
    wrapper = qa.ownerDocument.createElement('div');
    wrapper.className = 'rwd-text-col';
  }

  const pinnedImg = qa.querySelector(':scope > img');

  let changed = false;
  const nodes = Array.from(qa.childNodes);
  for (const node of nodes) {
    if (node === wrapper || node === pinnedImg) continue;
    wrapper.appendChild(node);
    changed = true;
  }

  if (qa.lastChild !== wrapper) {
    qa.appendChild(wrapper);
    changed = true;
  }

  return changed;
}

/**
 * Undo reorganizeQaLayout: move the text column's children back into #qa and
 * drop the wrapper. No DOM write when there is no wrapper.
 * @param {Element} qa
 * @returns {boolean} Whether the DOM actually changed
 */
export function restoreQaLayout(qa) {
  const wrapper = qa.querySelector(':scope > .rwd-text-col');
  if (!wrapper) return false;
  while (wrapper.firstChild) qa.insertBefore(wrapper.firstChild, wrapper);
  wrapper.remove();
  return true;
}

/**
 * When the #answer divider first appears, scroll #qa_box to the bottom once.
 * @param {Element} qa
 * @param {ParentNode} root
 * @param {{ schedule?: (fn: () => void) => void }} [opts]
 * @returns {boolean} Whether a scroll was scheduled
 */
export function scrollToAnswerIfNeeded(qa, root, opts = {}) {
  const schedule = opts.schedule ?? ((fn) => setTimeout(fn, 0));
  const answerHr = qa.querySelector('#answer');
  if (!answerHr || answerHr.dataset.rwdScrolled) return false;

  answerHr.dataset.rwdScrolled = '1';
  const qaBox = root.querySelector('#qa_box');
  if (qaBox) {
    schedule(() => {
      qaBox.scrollTop = qaBox.scrollHeight;
    });
  }
  return true;
}

/**
 * Process the current card: reorganize layout, scroll to answer, autoplay.
 * @param {object} ctx
 * @param {ParentNode} ctx.root
 * @param {string | null} ctx.lastCardCounts
 * @param {(word: HTMLAudioElement, sentence?: HTMLAudioElement | null) => void} [ctx.onNewCardAudios]
 * @param {{ schedule?: (fn: () => void) => void }} [ctx.scrollOpts]
 * @param {boolean} [ctx.layout=true] Apply layout changes (reorganize + scroll); false restores the original DOM
 * @returns {{ changed: boolean, lastCardCounts: string | null, isNewCard: boolean }}
 */
export function processCard(ctx) {
  const { root, onNewCardAudios, scrollOpts, layout = true } = ctx;
  let { lastCardCounts } = ctx;

  const qa = root.querySelector('#qa');
  if (!qa) {
    return { changed: false, lastCardCounts, isNewCard: false };
  }

  let changed;
  if (layout) {
    changed = reorganizeQaLayout(qa);
    scrollToAnswerIfNeeded(qa, root, scrollOpts);
  } else {
    changed = restoreQaLayout(qa);
  }

  const counts = readCardCounts(root);
  const { isNewCard, nextLastCardCounts } = detectNewCard(counts, lastCardCounts);
  lastCardCounts = nextLastCardCounts;

  if (isNewCard && onNewCardAudios) {
    const audios = qa.querySelectorAll('audio');
    if (audios[0]) {
      onNewCardAudios(audios[0], audios[1] ?? null);
    }
  }

  return { changed, lastCardCounts, isNewCard };
}

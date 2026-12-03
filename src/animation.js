export const REVEAL_CLASS = 'baw-reveal';
export const CARD_IN_CLASS = 'baw-card-in';
export const ANS_IN_CLASS = 'baw-ans-in';

const RATING_COUNT = 4; // Again / Hard / Good / Easy

/**
 * @param {Document} doc
 * @returns {boolean}
 */
function prefersReducedMotion(doc) {
  const view = doc.defaultView;
  if (!view || typeof view.matchMedia !== 'function') return false;
  return view.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Add `className` to `el` so its CSS animation plays from the start, and
 * remove it again once that animation ends.
 * @param {Element} el
 * @param {string} className
 */
function play(el, className) {
  if (el.classList.contains(className)) {
    // Restart a running animation (e.g. rapid card changes).
    el.classList.remove(className);
    void /** @type {HTMLElement} */ (el).offsetWidth;
  }
  el.classList.add(className);
  el.addEventListener('animationend', function onEnd(e) {
    if (e.target !== el) return; // ignore animations bubbling up from children
    el.removeEventListener('animationend', onEnd);
    el.classList.remove(className);
  });
}

/**
 * Which side of the card is showing, from the answer-area buttons:
 * one button ("Show Answer") = question, four ratings = answer.
 * @param {Document} doc
 * @returns {'question' | 'answer' | 'none'}
 */
function readSide(doc) {
  const count = doc.querySelectorAll('#ansarea button').length;
  if (count === RATING_COUNT) return 'answer';
  if (count === 1) return 'question';
  return 'none';
}

/**
 * Flip / card-change animations. Pure CSS keyframes on transform + opacity;
 * JS only toggles classes, so there is no per-frame work.
 *
 * - Reveal (question -> answer): content after `#answer` fades in when the
 *   template has that divider; otherwise the whole card content fades in
 *   (templates that replace the front on the back side).
 * - Card change (answer -> question): `#qa` slides in from the right (with a
 *   slight scale-up) so it reads clearly.
 * - Either way the answer area (`#ansarea`) fades in as its buttons swap.
 *
 * Nothing is animated on the first pass, so a page load does not flash.
 * With `enabled: false` only the side is tracked, so re-enabling never plays a stale animation.
 * @param {Document} doc
 */
export function createAnimationController(doc) {
  /** @type {'question' | 'answer' | 'none' | null} */
  let lastSide = null;

  /** @returns {{ revealed: boolean, cardChanged: boolean }} */
  function update({ enabled = true } = {}) {
    const qa = doc.querySelector('#qa');
    const side = readSide(doc);
    const previous = lastSide;
    if (side !== 'none') lastSide = side;
    if (!qa || side === 'none' || previous === null || !enabled || prefersReducedMotion(doc)) {
      return { revealed: false, cardChanged: false };
    }

    const ansarea = doc.querySelector('#ansarea');
    if (ansarea && previous !== side) play(ansarea, ANS_IN_CLASS);

    if (previous === 'question' && side === 'answer') {
      const answer = qa.querySelector('#answer');
      if (answer) {
        /** @type {Element | null} */
        let el = answer;
        while (el) {
          play(el, REVEAL_CLASS);
          el = el.nextElementSibling;
        }
      } else {
        play(qa.querySelector(':scope > .rwd-text-col') ?? qa, REVEAL_CLASS);
      }
      return { revealed: true, cardChanged: false };
    }

    if (previous === 'answer' && side === 'question') {
      play(qa, CARD_IN_CLASS);
      return { revealed: false, cardChanged: true };
    }

    return { revealed: false, cardChanged: false };
  }

  return { update };
}

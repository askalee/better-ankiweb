import { beforeEach, describe, expect, it } from 'vitest';
import {
  createAnimationController,
  ANS_IN_CLASS,
  CARD_IN_CLASS,
  REVEAL_CLASS,
} from '../src/animation.js';

const ONE = '<button>Show Answer</button>';
const FOUR = '<button>Again</button><button>Hard</button><button>Good</button><button>Easy</button>';

function render({ side, withDivider = false }) {
  const body =
    side === 'question'
      ? '<p id="front">front</p>'
      : withDivider
        ? '<p id="front">front</p><hr id="answer"><p id="back1">b1</p><p id="back2">b2</p>'
        : '<p id="back1">b1</p><p id="back2">b2</p>';
  document.body.innerHTML = `
    <div id="qa"><div class="rwd-text-col">${body}</div></div>
    <div id="ansarea">${side === 'question' ? ONE : FOUR}</div>`;
}

const $ = (sel) => document.querySelector(sel);

function endAnimation(el) {
  el.dispatchEvent(new Event('animationend', { bubbles: true }));
}

describe('createAnimationController', () => {
  /** @type {ReturnType<typeof createAnimationController>} */
  let anim;

  beforeEach(() => {
    anim = createAnimationController(document);
  });

  it('does not animate on the first pass (page load)', () => {
    render({ side: 'answer' });
    expect(anim.update()).toEqual({ revealed: false, cardChanged: false });
    expect(document.querySelector(`.${REVEAL_CLASS}`)).toBeNull();
    expect(document.querySelector(`.${CARD_IN_CLASS}`)).toBeNull();
  });

  it('fades in the whole card content when the answer side has no #answer divider', () => {
    render({ side: 'question' });
    anim.update();
    render({ side: 'answer' });
    expect(anim.update()).toEqual({ revealed: true, cardChanged: false });
    expect($('.rwd-text-col').classList.contains(REVEAL_CLASS)).toBe(true);
  });

  it('fades in only #answer and what follows when the divider exists', () => {
    render({ side: 'question' });
    anim.update();
    render({ side: 'answer', withDivider: true });
    expect(anim.update().revealed).toBe(true);

    expect($('#answer').classList.contains(REVEAL_CLASS)).toBe(true);
    expect($('#back1').classList.contains(REVEAL_CLASS)).toBe(true);
    expect($('#back2').classList.contains(REVEAL_CLASS)).toBe(true);
    expect($('#front').classList.contains(REVEAL_CLASS)).toBe(false);
    expect($('.rwd-text-col').classList.contains(REVEAL_CLASS)).toBe(false);
  });

  it('does not replay the reveal on later updates of the same side', () => {
    render({ side: 'question' });
    anim.update();
    render({ side: 'answer' });
    anim.update();
    endAnimation($('.rwd-text-col'));
    expect($('.rwd-text-col').classList.contains(REVEAL_CLASS)).toBe(false);

    expect(anim.update()).toEqual({ revealed: false, cardChanged: false });
    expect($('.rwd-text-col').classList.contains(REVEAL_CLASS)).toBe(false);
  });

  it("removes each class when that element's own animation ends", () => {
    render({ side: 'question' });
    anim.update();
    render({ side: 'answer', withDivider: true });
    anim.update();
    endAnimation($('#back2'));
    expect($('#back2').classList.contains(REVEAL_CLASS)).toBe(false);
    expect($('#back1').classList.contains(REVEAL_CLASS)).toBe(true);
  });

  it('ignores animationend events bubbling up from children', () => {
    render({ side: 'answer' });
    anim.update();
    render({ side: 'question' });
    anim.update();
    expect($('#qa').classList.contains(CARD_IN_CLASS)).toBe(true);
    endAnimation($('#front'));
    expect($('#qa').classList.contains(CARD_IN_CLASS)).toBe(true);
  });

  it('slides the card in when the answer side goes back to the question side', () => {
    render({ side: 'answer' });
    anim.update();
    render({ side: 'question' });
    expect(anim.update()).toEqual({ revealed: false, cardChanged: true });
    expect($('#qa').classList.contains(CARD_IN_CLASS)).toBe(true);

    endAnimation($('#qa'));
    expect($('#qa').classList.contains(CARD_IN_CLASS)).toBe(false);
  });

  it('does not slide the card in again on later updates of the same question', () => {
    render({ side: 'answer' });
    anim.update();
    render({ side: 'question' });
    anim.update();
    endAnimation($('#qa'));
    expect(anim.update().cardChanged).toBe(false);
  });

  it('restarts the card animation on rapid card changes', () => {
    render({ side: 'answer' });
    anim.update();
    render({ side: 'question' });
    anim.update();
    const qa = $('#qa');
    expect(qa.classList.contains(CARD_IN_CLASS)).toBe(true);

    // Flip and grade the next card before the first slide-in ended (same #qa node).
    $('#ansarea').innerHTML = FOUR;
    anim.update();
    $('#ansarea').innerHTML = ONE;
    expect(anim.update().cardChanged).toBe(true);
    expect(qa.classList.contains(CARD_IN_CLASS)).toBe(true);
  });

  it('keeps the previous side when the buttons are briefly missing', () => {
    render({ side: 'answer' });
    anim.update();
    $('#ansarea').innerHTML = '';
    expect(anim.update()).toEqual({ revealed: false, cardChanged: false });
    $('#ansarea').innerHTML = ONE;
    expect(anim.update().cardChanged).toBe(true);
  });

  it('fades in the answer area on both reveal and card change, but not on load', () => {
    render({ side: 'question' });
    anim.update();
    expect($('#ansarea').classList.contains(ANS_IN_CLASS)).toBe(false);

    render({ side: 'answer' });
    anim.update();
    expect($('#ansarea').classList.contains(ANS_IN_CLASS)).toBe(true);
    endAnimation($('#ansarea'));
    expect($('#ansarea').classList.contains(ANS_IN_CLASS)).toBe(false);

    render({ side: 'question' });
    anim.update();
    expect($('#ansarea').classList.contains(ANS_IN_CLASS)).toBe(true);
  });

  it('does not replay the answer-area fade while the side is unchanged', () => {
    render({ side: 'question' });
    anim.update();
    render({ side: 'answer' });
    anim.update();
    endAnimation($('#ansarea'));
    anim.update();
    expect($('#ansarea').classList.contains(ANS_IN_CLASS)).toBe(false);
  });

  it('does nothing when #qa is missing', () => {
    document.body.innerHTML = `<div id="ansarea">${ONE}</div>`;
    expect(anim.update()).toEqual({ revealed: false, cardChanged: false });
  });

  it('skips animations when the user prefers reduced motion', () => {
    const original = window.matchMedia;
    window.matchMedia = () => ({ matches: true });
    try {
      render({ side: 'question' });
      anim.update();
      render({ side: 'answer' });
      expect(anim.update().revealed).toBe(false);
      expect(document.querySelector(`.${REVEAL_CLASS}`)).toBeNull();
      render({ side: 'question' });
      expect(anim.update().cardChanged).toBe(false);
    } finally {
      window.matchMedia = original;
    }
  });

  it('does not play while disabled, and does not replay stale changes when re-enabled', () => {
    render({ side: 'question' });
    anim.update({ enabled: false });
    render({ side: 'answer' });
    expect(anim.update({ enabled: false })).toEqual({ revealed: false, cardChanged: false });
    expect($('#qa .rwd-text-col').classList.contains(REVEAL_CLASS)).toBe(false);
    expect($('#ansarea').classList.contains(ANS_IN_CLASS)).toBe(false);

    // Re-enabled: same side, nothing to play; the next real change does.
    expect(anim.update({ enabled: true })).toEqual({ revealed: false, cardChanged: false });
    render({ side: 'question' });
    expect(anim.update({ enabled: true }).cardChanged).toBe(true);
  });
});

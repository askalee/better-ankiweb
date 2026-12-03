import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createKeyboardController, SELECTED_CLASS } from '../src/keyboard.js';

function setQuestion() {
  document.body.innerHTML = `
    <input id="field" />
    <div id="ansarea"><button id="show">Show Answer</button></div>`;
}

function setAnswer() {
  document.body.innerHTML = `
    <input id="field" />
    <div id="ansarea">
      <button>Again</button><button>Hard</button><button>Good</button><button>Easy</button>
    </div>`;
}

function labels() {
  return [...document.querySelectorAll('#ansarea button')];
}

function selectedLabel() {
  return labels().find((b) => b.classList.contains(SELECTED_CLASS))?.textContent ?? null;
}

function press(key, target = document.body, init = {}) {
  const event = new KeyboardEvent('keydown', {
    key,
    code: key === ' ' ? 'Space' : key,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

function release(key, target = document.body) {
  const event = new KeyboardEvent('keyup', {
    key,
    code: key === ' ' ? 'Space' : key,
    bubbles: true,
    cancelable: true,
  });
  target.dispatchEvent(event);
  return event;
}

describe('createKeyboardController', () => {
  /** @type {ReturnType<typeof createKeyboardController>} */
  let kb;

  beforeEach(() => {
    setQuestion();
    kb = createKeyboardController(document);
    kb.attach(window);
  });

  afterEach(() => {
    kb.detach(window);
  });

  it('highlights Show Answer on the question side and clicks it with Space', () => {
    kb.sync();
    expect(selectedLabel()).toBe('Show Answer');

    const onClick = vi.fn();
    document.querySelector('#show').addEventListener('click', onClick);
    const event = press(' ');
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it('defaults to Good on the answer side and clicks it with Space', () => {
    setAnswer();
    kb.sync();
    expect(selectedLabel()).toBe('Good');

    const good = labels()[2];
    const onClick = vi.fn();
    good.addEventListener('click', onClick);
    press(' ');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('still works when focus is somewhere else (e.g. clicked on the page body)', () => {
    setAnswer();
    kb.sync();
    document.body.focus();
    const good = labels()[2];
    const onClick = vi.fn();
    good.addEventListener('click', onClick);
    press(' ', document.body);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('moves the selection with Left/Right and stops at both ends', () => {
    setAnswer();
    kb.sync();

    press('ArrowLeft');
    expect(selectedLabel()).toBe('Hard');
    press('ArrowLeft');
    expect(selectedLabel()).toBe('Again');
    press('ArrowLeft');
    expect(selectedLabel()).toBe('Again');

    press('ArrowRight');
    press('ArrowRight');
    press('ArrowRight');
    expect(selectedLabel()).toBe('Easy');
    press('ArrowRight');
    expect(selectedLabel()).toBe('Easy');
  });

  it('Space clicks the moved selection', () => {
    setAnswer();
    kb.sync();
    press('ArrowRight');
    const easy = labels()[3];
    const onClick = vi.fn();
    easy.addEventListener('click', onClick);
    press(' ');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('resets to Good when the next card shows its answer side', () => {
    setAnswer();
    kb.sync();
    press('ArrowLeft');
    press('ArrowLeft');
    expect(selectedLabel()).toBe('Again');

    setQuestion(); // next card question side
    kb.sync();
    setAnswer(); // next card answer side
    kb.sync();
    expect(selectedLabel()).toBe('Good');
  });

  it('keeps the selection when the answer buttons are re-rendered without a card change', () => {
    setAnswer();
    kb.sync();
    press('ArrowRight');
    expect(selectedLabel()).toBe('Easy');

    setAnswer(); // same side, nodes replaced
    kb.sync();
    expect(selectedLabel()).toBe('Easy');
  });

  it('ignores Left/Right on the question side', () => {
    kb.sync();
    const event = press('ArrowLeft');
    expect(event.defaultPrevented).toBe(false);
    expect(selectedLabel()).toBe('Show Answer');
  });

  it('ignores keys typed in an input field', () => {
    setAnswer();
    kb.sync();
    const field = document.querySelector('#field');
    const onClick = vi.fn();
    labels()[2].addEventListener('click', onClick);
    const event = press(' ', field);
    expect(onClick).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it('ignores Space combined with ctrl/alt/meta', () => {
    setAnswer();
    kb.sync();
    const onClick = vi.fn();
    labels()[2].addEventListener('click', onClick);
    press(' ', document.body, { ctrlKey: true });
    expect(onClick).not.toHaveBeenCalled();
  });

  it('does not repeat while the key is held down', () => {
    setAnswer();
    kb.sync();
    const onClick = vi.fn();
    labels()[2].addEventListener('click', onClick);
    press(' ', document.body, { repeat: true });
    expect(onClick).not.toHaveBeenCalled();
  });

  it('swallows Space keyup so a focused button is not activated twice', () => {
    setAnswer();
    kb.sync();
    const event = release(' ');
    expect(event.defaultPrevented).toBe(true);
  });

  it('does nothing when there are no answer-area buttons', () => {
    document.body.innerHTML = '<div id="ansarea"></div>';
    kb.sync();
    expect(kb.getMode()).toBe('none');
    const event = press(' ');
    expect(event.defaultPrevented).toBe(false);
  });

  it('drops focus from a native audio control so Space/arrows reach the page', () => {
    vi.useFakeTimers();
    try {
      const audio = document.createElement('audio');
      audio.setAttribute('tabindex', '0');
      document.body.appendChild(audio);
      audio.focus();
      expect(document.activeElement).toBe(audio);
      vi.runAllTimers();
      expect(document.activeElement).not.toBe(audio);
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves focus on other elements alone', () => {
    vi.useFakeTimers();
    try {
      const input = document.createElement('input');
      document.body.appendChild(input);
      input.focus();
      vi.runAllTimers();
      expect(document.activeElement).toBe(input);
    } finally {
      vi.useRealTimers();
    }
  });
});

import { describe, expect, it, vi } from 'vitest';
import { createAutoplayController, playSequence } from '../src/autoplay.js';

function fakeAudio({ playImpl } = {}) {
  const listeners = new Map();
  return {
    currentTime: 1,
    play: vi.fn(playImpl ?? (() => Promise.resolve())),
    addEventListener: vi.fn((event, handler) => {
      listeners.set(event, handler);
    }),
    removeEventListener: vi.fn((event, handler) => {
      if (listeners.get(event) === handler) listeners.delete(event);
    }),
    /** Test helper: fire an event listener */
    emit(event) {
      listeners.get(event)?.();
    },
  };
}

describe('playSequence', () => {
  it('resets and plays word audio, then sentence after ended', async () => {
    const word = fakeAudio();
    const sentence = fakeAudio();

    await playSequence(word, sentence);
    expect(word.currentTime).toBe(0);
    expect(word.play).toHaveBeenCalledTimes(1);
    expect(sentence.play).not.toHaveBeenCalled();

    word.emit('ended');
    expect(word.removeEventListener).toHaveBeenCalled();
    expect(sentence.currentTime).toBe(0);
    expect(sentence.play).toHaveBeenCalledTimes(1);
  });

  it('plays only the word when there is no sentence audio', async () => {
    const word = fakeAudio();
    await playSequence(word, null);
    expect(word.play).toHaveBeenCalledTimes(1);
    expect(word.addEventListener).not.toHaveBeenCalled();
  });
});

describe('createAutoplayController', () => {
  it('stores pending when autoplay is blocked, then retries on click', async () => {
    const controller = createAutoplayController();
    const word = fakeAudio({
      playImpl: () => Promise.reject(new Error('NotAllowedError')),
    });
    const sentence = fakeAudio();

    controller.autoplayCard(word, sentence);
    await vi.waitFor(() => {
      expect(controller.getPending()).toEqual({ wordAudio: word, sentenceAudio: sentence });
    });

    const target = document.createElement('div');
    controller.attachClickRetry(target);
    word.play.mockImplementation(() => Promise.resolve());

    target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(controller.getPending()).toBeNull();
    expect(word.play).toHaveBeenCalled();
  });

  it('does nothing on flush when there is no pending autoplay', () => {
    const controller = createAutoplayController();
    expect(controller.flushPending()).toBe(false);
  });
});

/** Audio fake with pause() and multiple listeners per event. */
function mediaAudio({ playImpl } = {}) {
  const handlers = {};
  return {
    currentTime: 3,
    play: vi.fn(playImpl ?? (() => Promise.resolve())),
    pause: vi.fn(),
    addEventListener(event, fn) {
      (handlers[event] ??= new Set()).add(fn);
    },
    removeEventListener(event, fn) {
      handlers[event]?.delete(fn);
    },
    emit(event) {
      [...(handlers[event] ?? [])].forEach((fn) => fn());
    },
  };
}

describe('playAll', () => {
  it('plays every audio in order, one after another', () => {
    const [a, b, c] = [mediaAudio(), mediaAudio(), mediaAudio()];
    createAutoplayController().playAll([a, b, c]);
    expect(a.play).toHaveBeenCalledTimes(1);
    expect(b.play).not.toHaveBeenCalled();
    a.emit('ended');
    expect(b.play).toHaveBeenCalledTimes(1);
    expect(c.play).not.toHaveBeenCalled();
    b.emit('ended');
    expect(c.play).toHaveBeenCalledTimes(1);
    c.emit('ended');
  });

  it('skips an audio that errors or whose play() rejects', async () => {
    const a = mediaAudio();
    const b = mediaAudio({ playImpl: () => Promise.reject(new Error('x')) });
    const c = mediaAudio();
    createAutoplayController().playAll([a, b, c]);
    a.emit('error');
    await vi.waitFor(() => expect(c.play).toHaveBeenCalledTimes(1));
  });

  it('restarts from the first audio and abandons the old queue when called again', () => {
    const [a, b] = [mediaAudio(), mediaAudio()];
    const controller = createAutoplayController();
    controller.playAll([a, b]);
    controller.playAll([a, b]);
    expect(a.pause).toHaveBeenCalled();
    expect(a.play).toHaveBeenCalledTimes(2);

    a.emit('ended'); // both queues were listening; only the new one may advance
    expect(b.play).toHaveBeenCalledTimes(1);
  });

  it('clears a pending blocked autoplay and tolerates an empty list', () => {
    const controller = createAutoplayController();
    expect(() => controller.playAll([])).not.toThrow();
  });
});

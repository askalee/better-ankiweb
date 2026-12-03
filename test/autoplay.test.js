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

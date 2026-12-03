/**
 * Play word audio, then sentence audio. Does not handle autoplay blocking.
 * @param {HTMLAudioElement} wordAudio
 * @param {HTMLAudioElement | null | undefined} sentenceAudio
 * @returns {Promise<void> | undefined}
 */
export function playSequence(wordAudio, sentenceAudio) {
  try {
    wordAudio.currentTime = 0;
  } catch {
    /* Some browsers throw if currentTime is set before the media is ready */
  }
  if (sentenceAudio) {
    const onWordEnded = () => {
      wordAudio.removeEventListener('ended', onWordEnded);
      try {
        sentenceAudio.currentTime = 0;
      } catch {
        /* ignore */
      }
      sentenceAudio.play().catch(() => {});
    };
    wordAudio.addEventListener('ended', onWordEnded);
  }
  return wordAudio.play();
}

/**
 * Autoplay controller: try to play; if the browser blocks it, keep pending
 * and retry on the first click.
 */
export function createAutoplayController() {
  /** @type {{ wordAudio: HTMLAudioElement, sentenceAudio: HTMLAudioElement | null | undefined } | null} */
  let pendingAutoplay = null;

  function flushPending() {
    if (!pendingAutoplay) return false;
    const { wordAudio, sentenceAudio } = pendingAutoplay;
    pendingAutoplay = null;
    playSequence(wordAudio, sentenceAudio);
    return true;
  }

  /**
   * @param {HTMLAudioElement} wordAudio
   * @param {HTMLAudioElement | null | undefined} sentenceAudio
   */
  function autoplayCard(wordAudio, sentenceAudio) {
    const p = playSequence(wordAudio, sentenceAudio);
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        pendingAutoplay = { wordAudio, sentenceAudio };
      });
    }
  }

  /** @param {Document | EventTarget} target */
  function attachClickRetry(target) {
    target.addEventListener(
      'click',
      () => {
        flushPending();
      },
      true
    );
  }

  return {
    autoplayCard,
    flushPending,
    attachClickRetry,
    getPending: () => pendingAutoplay,
  };
}

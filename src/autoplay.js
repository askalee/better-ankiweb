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

  /** @type {number} */
  let queueToken = 0;
  /** @type {HTMLAudioElement[]} */
  let lastQueue = [];

  /**
   * Play every audio once, in order, one at a time. A new call stops whatever
   * is playing (including a card autoplay) and starts again from the first.
   * A broken audio (error / rejected play) is skipped.
   * @param {Iterable<HTMLAudioElement>} audios
   */
  function playAll(audios) {
    const list = Array.from(audios);
    const token = ++queueToken;
    pendingAutoplay = null;

    for (const audio of new Set([...lastQueue, ...list])) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        /* ignore: media not ready */
      }
    }
    lastQueue = list;

    let index = 0;
    const next = () => {
      if (token !== queueToken || index >= list.length) return;
      const audio = list[index++];
      let advanced = false;
      const advance = () => {
        if (advanced) return;
        advanced = true;
        audio.removeEventListener('ended', advance);
        audio.removeEventListener('error', advance);
        next();
      };
      audio.addEventListener('ended', advance);
      audio.addEventListener('error', advance);
      try {
        audio.currentTime = 0;
      } catch {
        /* ignore */
      }
      const p = audio.play();
      if (p && typeof p.catch === 'function') p.catch(advance);
    };
    next();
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
    playAll,
    flushPending,
    attachClickRetry,
    getPending: () => pendingAutoplay,
  };
}

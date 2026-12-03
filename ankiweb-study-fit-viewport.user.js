// ==UserScript==
// @name         AnkiWeb Study - Fit to Viewport (RWD)
// @namespace    local.ankiweb.fit-viewport
// @version      2.9.0
// @description  Fit AnkiWeb study into the viewport; side-by-side image/text on wide screens; auto-scroll after reveal; autoplay word then sentence audio; fixes missed card-change detection/autoplay
// @author       askalee
// @match        https://ankiuser.net/study*
// @run-at       document-start
// @grant        GM_addStyle
// @downloadURL  https://raw.githubusercontent.com/askalee/better-ankiweb/main/ankiweb-study-fit-viewport.user.js
// @updateURL    https://raw.githubusercontent.com/askalee/better-ankiweb/main/ankiweb-study-fit-viewport.user.js
// ==/UserScript==

(() => {
  // src/css.js
  var CSS = `
  html, body {
    height: 100% !important;
    overflow: hidden !important;
  }
  main.container {
    display: flex !important;
    flex-direction: column !important;
    height: calc(100vh - 75px) !important;
    max-height: calc(100vh - 75px) !important;
    overflow: hidden !important;
    margin-bottom: 0 !important;
    padding-bottom: 8px !important;
  }
  #quiz {
    display: flex !important;
    flex-direction: column !important;
    flex: 1 1 auto !important;
    min-height: 0 !important;
  }
  #qa_box {
    flex: 1 1 auto !important;
    min-height: 0 !important;
    overflow-y: auto !important;
  }
  #ansarea-pad, #ansarea {
    flex: 0 0 auto !important;
  }

  /* Force left-aligned text; override card templates that use text-align:center */
  #qa .rwd-text-col,
  #qa .rwd-text-col * {
    text-align: left !important;
  }

  /* ---- Narrow screens (default): text/audio on top, image centered below ---- */
  @media (max-width: 899px) {
    #qa {
      display: block !important;
    }
    #qa .rwd-text-col {
      width: 100% !important;
    }
    #qa img {
      display: block !important;
      max-height: 38vh !important;
      max-width: 100% !important;
      width: auto !important;
      height: auto !important;
      object-fit: contain !important;
      margin: 8px auto !important;
    }
  }

  /* ---- Wide screens: image ~40% on the left, text column flexible on the right ---- */
  @media (min-width: 900px) {
    #qa {
      display: flex !important;
      align-items: flex-start !important;
      gap: 24px !important;
    }
    #qa .rwd-text-col {
      flex: 1 1 auto !important;
      min-width: 0 !important;
    }
    #qa img {
      flex: 0 0 40% !important;
      max-width: 40% !important;
      max-height: 65vh !important;
      width: auto !important;
      height: auto !important;
      object-fit: contain !important;
      margin: 0 !important;
    }
  }
`;
  function injectStyle(root = globalThis) {
    if (typeof root.GM_addStyle === "function") {
      root.GM_addStyle(CSS);
      return "gm";
    }
    const doc = root.document;
    const style = doc.createElement("style");
    style.textContent = CSS;
    doc.documentElement.appendChild(style);
    return "style";
  }

  // src/autoplay.js
  function playSequence(wordAudio, sentenceAudio) {
    try {
      wordAudio.currentTime = 0;
    } catch (e) {
    }
    if (sentenceAudio) {
      const onWordEnded = () => {
        wordAudio.removeEventListener("ended", onWordEnded);
        try {
          sentenceAudio.currentTime = 0;
        } catch (e) {
        }
        sentenceAudio.play().catch(() => {
        });
      };
      wordAudio.addEventListener("ended", onWordEnded);
    }
    return wordAudio.play();
  }
  function createAutoplayController() {
    let pendingAutoplay = null;
    function flushPending() {
      if (!pendingAutoplay) return false;
      const { wordAudio, sentenceAudio } = pendingAutoplay;
      pendingAutoplay = null;
      playSequence(wordAudio, sentenceAudio);
      return true;
    }
    function autoplayCard(wordAudio, sentenceAudio) {
      const p = playSequence(wordAudio, sentenceAudio);
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          pendingAutoplay = { wordAudio, sentenceAudio };
        });
      }
    }
    function attachClickRetry(target) {
      target.addEventListener(
        "click",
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
      getPending: () => pendingAutoplay
    };
  }

  // src/process-card.js
  function readCardCounts(root) {
    const countsEl = root.querySelector(".float-end");
    return countsEl ? countsEl.textContent.trim() : null;
  }
  function detectNewCard(counts, lastCardCounts) {
    const isNewCard = counts !== null && counts !== lastCardCounts;
    return {
      isNewCard,
      nextLastCardCounts: counts !== null ? counts : lastCardCounts
    };
  }
  function reorganizeQaLayout(qa) {
    let wrapper = qa.querySelector(":scope > .rwd-text-col");
    if (!wrapper) {
      wrapper = qa.ownerDocument.createElement("div");
      wrapper.className = "rwd-text-col";
    }
    const pinnedImg = qa.querySelector(":scope > img");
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
  function scrollToAnswerIfNeeded(qa, root, opts = {}) {
    var _a;
    const schedule = (_a = opts.schedule) != null ? _a : ((fn) => setTimeout(fn, 0));
    const answerHr = qa.querySelector("#answer");
    if (!answerHr || answerHr.dataset.rwdScrolled) return false;
    answerHr.dataset.rwdScrolled = "1";
    const qaBox = root.querySelector("#qa_box");
    if (qaBox) {
      schedule(() => {
        qaBox.scrollTop = qaBox.scrollHeight;
      });
    }
    return true;
  }
  function processCard(ctx) {
    var _a;
    const { root, onNewCardAudios, scrollOpts } = ctx;
    let { lastCardCounts } = ctx;
    const qa = root.querySelector("#qa");
    if (!qa) {
      return { changed: false, lastCardCounts, isNewCard: false };
    }
    const changed = reorganizeQaLayout(qa);
    scrollToAnswerIfNeeded(qa, root, scrollOpts);
    const counts = readCardCounts(root);
    const { isNewCard, nextLastCardCounts } = detectNewCard(counts, lastCardCounts);
    lastCardCounts = nextLastCardCounts;
    if (isNewCard && onNewCardAudios) {
      const audios = qa.querySelectorAll("audio");
      if (audios[0]) {
        onNewCardAudios(audios[0], (_a = audios[1]) != null ? _a : null);
      }
    }
    return { changed, lastCardCounts, isNewCard };
  }

  // src/observer.js
  function bindQuizObserver(root, process, deps = {}) {
    var _a;
    const Observer = (_a = deps.createObserver) != null ? _a : MutationObserver;
    const observer = new Observer(() => {
      observer.disconnect();
      process();
      observe();
    });
    function observe() {
      const target = root.querySelector("#quiz") || root.querySelector("body") || root;
      observer.observe(
        /** @type {Node} */
        target,
        {
          childList: true,
          subtree: true,
          characterData: true
        }
      );
    }
    function start() {
      process();
      observe();
    }
    return { observer, observe, start };
  }

  // src/main.js
  function boot(win = globalThis) {
    const doc = win.document;
    injectStyle(win);
    const autoplay = createAutoplayController();
    autoplay.attachClickRetry(doc);
    let lastCardCounts = null;
    function runProcess() {
      const result = processCard({
        root: doc,
        lastCardCounts,
        onNewCardAudios: (word, sentence) => autoplay.autoplayCard(word, sentence)
      });
      lastCardCounts = result.lastCardCounts;
    }
    const { start } = bindQuizObserver(doc, runProcess);
    if (doc.readyState === "loading") {
      doc.addEventListener("DOMContentLoaded", start);
    } else {
      start();
    }
    return { runProcess, autoplay };
  }

  // src/entry.js
  boot();
})();

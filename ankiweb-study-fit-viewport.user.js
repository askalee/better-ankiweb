// ==UserScript==
// @name         AnkiWeb Study - Fit to Viewport (RWD)
// @namespace    local.ankiweb.fit-viewport
// @version      2.10.0
// @description  Fit AnkiWeb study into the viewport; side-by-side image/text on wide screens; auto-scroll after reveal; autoplay word then sentence audio; fixes missed card-change detection/autoplay; focus-independent Space and Left/Right keyboard control of the answer buttons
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

  /* Keyboard-selected answer button (Space acts on it; Left/Right move it) */
  #ansarea button.baw-selected {
    background-color: #f59f00 !important;
    border-color: #b36b00 !important;
    color: #000 !important;
    box-shadow: 0 0 0 4px rgba(245, 159, 0, 0.45) !important;
    transform: scale(1.06);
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

  // src/keyboard.js
  var SELECTED_CLASS = "baw-selected";
  var DEFAULT_RATING_INDEX = 2;
  var RATING_COUNT = 4;
  function isEditable(target) {
    const el = (
      /** @type {HTMLElement | null} */
      target
    );
    if (!el || !el.tagName) return false;
    const tag = el.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (el.isContentEditable) return true;
    const attr = el.getAttribute && el.getAttribute("contenteditable");
    return attr !== null && attr !== void 0 && attr !== "false";
  }
  function createKeyboardController(doc) {
    let selectedIndex = DEFAULT_RATING_INDEX;
    let mode = "none";
    function getButtons() {
      return Array.from(doc.querySelectorAll("#ansarea button"));
    }
    function sync() {
      const buttons = getButtons();
      let next = "none";
      if (buttons.length === RATING_COUNT) next = "answer";
      else if (buttons.length === 1) next = "question";
      if (next !== "answer" || mode !== "answer") {
        selectedIndex = DEFAULT_RATING_INDEX;
      }
      mode = next;
      const active = next === "answer" ? selectedIndex : next === "question" ? 0 : -1;
      buttons.forEach((button, i) => {
        button.classList.toggle(SELECTED_CLASS, i === active);
      });
    }
    function currentButton() {
      var _a, _b;
      const buttons = getButtons();
      if (mode === "answer") return (_a = buttons[selectedIndex]) != null ? _a : null;
      if (mode === "question") return (_b = buttons[0]) != null ? _b : null;
      return null;
    }
    function shouldIgnore(e) {
      return e.ctrlKey || e.altKey || e.metaKey || isEditable(e.target);
    }
    function isSpace(e) {
      return e.key === " " || e.code === "Space";
    }
    function onKeyDown(e) {
      var _a;
      if (shouldIgnore(e)) return;
      const space = isSpace(e);
      const left = e.key === "ArrowLeft";
      const right = e.key === "ArrowRight";
      if (!space && !left && !right) return;
      sync();
      if (mode === "none") return;
      if (space) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.repeat) return;
        (_a = currentButton()) == null ? void 0 : _a.click();
        return;
      }
      if (mode !== "answer") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const delta = left ? -1 : 1;
      selectedIndex = Math.min(RATING_COUNT - 1, Math.max(0, selectedIndex + delta));
      sync();
    }
    function onKeyUp(e) {
      if (shouldIgnore(e) || !isSpace(e)) return;
      if (getButtons().length === 0) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    function attach(target = ((_a) => (_a = doc.defaultView) != null ? _a : doc)()) {
      target.addEventListener(
        "keydown",
        /** @type {EventListener} */
        onKeyDown,
        true
      );
      target.addEventListener(
        "keyup",
        /** @type {EventListener} */
        onKeyUp,
        true
      );
    }
    function detach(target = ((_b) => (_b = doc.defaultView) != null ? _b : doc)()) {
      target.removeEventListener(
        "keydown",
        /** @type {EventListener} */
        onKeyDown,
        true
      );
      target.removeEventListener(
        "keyup",
        /** @type {EventListener} */
        onKeyUp,
        true
      );
    }
    return {
      sync,
      attach,
      detach,
      onKeyDown,
      onKeyUp,
      getSelectedIndex: () => selectedIndex,
      getMode: () => mode
    };
  }

  // src/main.js
  function boot(win = globalThis) {
    const doc = win.document;
    injectStyle(win);
    const autoplay = createAutoplayController();
    autoplay.attachClickRetry(doc);
    const keyboard = createKeyboardController(doc);
    keyboard.attach(win);
    let lastCardCounts = null;
    function runProcess() {
      keyboard.sync();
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
    return { runProcess, autoplay, keyboard };
  }

  // src/entry.js
  boot();
})();

// ==UserScript==
// @name         AnkiWeb Study - Fit to Viewport (RWD)
// @namespace    local.ankiweb.fit-viewport
// @version      2.11.0
// @description  Fit AnkiWeb study into the viewport; side-by-side image/text on wide screens; auto-scroll after reveal; autoplay word then sentence audio; fixes missed card-change detection/autoplay; focus-independent Space and Left/Right keyboard control of the answer buttons; lightweight flip and card-change animations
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
    overflow-x: hidden !important; /* no horizontal scrollbar flash while a card slides in */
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

  /* ---- Flip / card-change animations: transform + opacity only (GPU composited) ---- */
  @media (prefers-reduced-motion: no-preference) {
    @keyframes baw-reveal {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: none; }
    }
    @keyframes baw-card-in {
      from { opacity: 0; transform: translateX(64px) scale(0.97); }
      to { opacity: 1; transform: none; }
    }
    @keyframes baw-ans-in {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    .baw-reveal {
      animation: baw-reveal 160ms ease-out both;
    }
    #qa.baw-card-in {
      animation: baw-card-in 240ms cubic-bezier(0.16, 1, 0.3, 1) both;
    }
    #ansarea.baw-ans-in {
      animation: baw-ans-in 200ms ease-out both;
    }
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

  // src/animation.js
  var REVEAL_CLASS = "baw-reveal";
  var CARD_IN_CLASS = "baw-card-in";
  var ANS_IN_CLASS = "baw-ans-in";
  var RATING_COUNT2 = 4;
  function prefersReducedMotion(doc) {
    const view = doc.defaultView;
    if (!view || typeof view.matchMedia !== "function") return false;
    return view.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  function play(el, className) {
    if (el.classList.contains(className)) {
      el.classList.remove(className);
      void /** @type {HTMLElement} */
      el.offsetWidth;
    }
    el.classList.add(className);
    el.addEventListener("animationend", function onEnd(e) {
      if (e.target !== el) return;
      el.removeEventListener("animationend", onEnd);
      el.classList.remove(className);
    });
  }
  function readSide(doc) {
    const count = doc.querySelectorAll("#ansarea button").length;
    if (count === RATING_COUNT2) return "answer";
    if (count === 1) return "question";
    return "none";
  }
  function createAnimationController(doc) {
    let lastSide = null;
    function update() {
      var _a;
      const qa = doc.querySelector("#qa");
      const side = readSide(doc);
      const previous = lastSide;
      if (side !== "none") lastSide = side;
      if (!qa || side === "none" || previous === null || prefersReducedMotion(doc)) {
        return { revealed: false, cardChanged: false };
      }
      const ansarea = doc.querySelector("#ansarea");
      if (ansarea && previous !== side) play(ansarea, ANS_IN_CLASS);
      if (previous === "question" && side === "answer") {
        const answer = qa.querySelector("#answer");
        if (answer) {
          let el = answer;
          while (el) {
            play(el, REVEAL_CLASS);
            el = el.nextElementSibling;
          }
        } else {
          play((_a = qa.querySelector(":scope > .rwd-text-col")) != null ? _a : qa, REVEAL_CLASS);
        }
        return { revealed: true, cardChanged: false };
      }
      if (previous === "answer" && side === "question") {
        play(qa, CARD_IN_CLASS);
        return { revealed: false, cardChanged: true };
      }
      return { revealed: false, cardChanged: false };
    }
    return { update };
  }

  // src/main.js
  function boot(win = globalThis) {
    const doc = win.document;
    injectStyle(win);
    const autoplay = createAutoplayController();
    autoplay.attachClickRetry(doc);
    const keyboard = createKeyboardController(doc);
    keyboard.attach(win);
    const animation = createAnimationController(doc);
    let lastCardCounts = null;
    function runProcess() {
      keyboard.sync();
      const result = processCard({
        root: doc,
        lastCardCounts,
        onNewCardAudios: (word, sentence) => autoplay.autoplayCard(word, sentence)
      });
      lastCardCounts = result.lastCardCounts;
      animation.update();
    }
    const { start } = bindQuizObserver(doc, runProcess);
    if (doc.readyState === "loading") {
      doc.addEventListener("DOMContentLoaded", start);
    } else {
      start();
    }
    return { runProcess, autoplay, keyboard, animation };
  }

  // src/entry.js
  boot();
})();

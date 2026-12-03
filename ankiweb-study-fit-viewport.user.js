// ==UserScript==
// @name         AnkiWeb Study - Fit to Viewport (RWD)
// @namespace    local.ankiweb.fit-viewport
// @version      2.15.0
// @description  Fit AnkiWeb study into the viewport; side-by-side image/text on wide screens; auto-scroll after reveal; autoplay word then sentence audio; fixes missed card-change detection/autoplay; focus-independent Space and Left/Right keyboard control of the answer buttons; lightweight flip and card-change animations; on/off switch for the layout changes; click blank card space or press numpad 0 to replay all audio in order; audio playback speed (Up/Down keys, panel, menu)
// @author       askalee
// @match        https://ankiuser.net/study*
// @run-at       document-start
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @downloadURL  https://raw.githubusercontent.com/askalee/better-ankiweb/main/ankiweb-study-fit-viewport.user.js
// @updateURL    https://raw.githubusercontent.com/askalee/better-ankiweb/main/ankiweb-study-fit-viewport.user.js
// ==/UserScript==

(() => {
  // src/css.js
  var CSS = `
  html.baw-layout,
  html.baw-layout body {
    height: 100% !important;
    overflow: hidden !important;
  }
  html.baw-layout main.container {
    display: flex !important;
    flex-direction: column !important;
    height: calc(100vh - 75px) !important;
    max-height: calc(100vh - 75px) !important;
    overflow: hidden !important;
    margin-bottom: 0 !important;
    padding-bottom: 8px !important;
  }
  html.baw-layout #quiz {
    display: flex !important;
    flex-direction: column !important;
    flex: 1 1 auto !important;
    min-height: 0 !important;
  }
  html.baw-layout #qa_box {
    flex: 1 1 auto !important;
    min-height: 0 !important;
    overflow-y: auto !important;
    overflow-x: hidden !important; /* no horizontal scrollbar flash while a card slides in */
  }
  html.baw-layout #ansarea-pad,
  html.baw-layout #ansarea {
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
    html.baw-layout .baw-reveal {
      animation: baw-reveal 160ms ease-out both;
    }
    html.baw-layout #qa.baw-card-in {
      animation: baw-card-in 240ms cubic-bezier(0.16, 1, 0.3, 1) both;
    }
    html.baw-layout #ansarea.baw-ans-in {
      animation: baw-ans-in 200ms ease-out both;
    }
  }

  /* Force left-aligned text; override card templates that use text-align:center */
  html.baw-layout #qa .rwd-text-col,
  html.baw-layout #qa .rwd-text-col * {
    text-align: left !important;
  }

  /* ---- Narrow screens (default): text/audio on top, image centered below ---- */
  @media (max-width: 899px) {
    html.baw-layout #qa {
      display: block !important;
    }
    html.baw-layout #qa .rwd-text-col {
      width: 100% !important;
    }
    html.baw-layout #qa img {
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
    html.baw-layout #qa {
      display: flex !important;
      align-items: flex-start !important;
      gap: 24px !important;
    }
    html.baw-layout #qa .rwd-text-col {
      flex: 1 1 auto !important;
      min-width: 0 !important;
    }
    html.baw-layout #qa img {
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
    let queueToken = 0;
    let lastQueue = [];
    function playAll(audios) {
      const list = Array.from(audios);
      const token = ++queueToken;
      pendingAutoplay = null;
      for (const audio of /* @__PURE__ */ new Set([...lastQueue, ...list])) {
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch (e) {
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
          audio.removeEventListener("ended", advance);
          audio.removeEventListener("error", advance);
          next();
        };
        audio.addEventListener("ended", advance);
        audio.addEventListener("error", advance);
        try {
          audio.currentTime = 0;
        } catch (e) {
        }
        const p = audio.play();
        if (p && typeof p.catch === "function") p.catch(advance);
      };
      next();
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
      playAll,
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
  function restoreQaLayout(qa) {
    const wrapper = qa.querySelector(":scope > .rwd-text-col");
    if (!wrapper) return false;
    while (wrapper.firstChild) qa.insertBefore(wrapper.firstChild, wrapper);
    wrapper.remove();
    return true;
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
    const { root, onNewCardAudios, scrollOpts, layout = true } = ctx;
    let { lastCardCounts } = ctx;
    const qa = root.querySelector("#qa");
    if (!qa) {
      return { changed: false, lastCardCounts, isNewCard: false };
    }
    let changed;
    if (layout) {
      changed = reorganizeQaLayout(qa);
      scrollToAnswerIfNeeded(qa, root, scrollOpts);
    } else {
      changed = restoreQaLayout(qa);
    }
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
      const target = root.querySelector("body") || root;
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
    function onFocusIn(e) {
      const el = (
        /** @type {HTMLElement | null} */
        e.target
      );
      if (!el || typeof el.matches !== "function" || !el.matches("audio, video")) return;
      setTimeout(() => {
        if (doc.activeElement === el) el.blur();
      }, 0);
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
      target.addEventListener(
        "focusin",
        /** @type {EventListener} */
        onFocusIn,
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
      target.removeEventListener(
        "focusin",
        /** @type {EventListener} */
        onFocusIn,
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
    function update({ enabled = true } = {}) {
      var _a;
      const qa = doc.querySelector("#qa");
      const side = readSide(doc);
      const previous = lastSide;
      if (side !== "none") lastSide = side;
      if (!qa || side === "none" || previous === null || !enabled || prefersReducedMotion(doc)) {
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

  // src/replay.js
  var INTERACTIVE = 'a, button, input, textarea, select, label, audio, video, img, [role="button"], [contenteditable]';
  function isBlankCardClick(doc, target) {
    var _a, _b;
    const el = (
      /** @type {Element | null} */
      target
    );
    if (!el || typeof el.closest !== "function") return false;
    if (!el.closest("#qa_box") || el.closest(INTERACTIVE)) return false;
    const selection = (_b = (_a = doc.defaultView) == null ? void 0 : _a.getSelection) == null ? void 0 : _b.call(_a);
    return !selection || selection.toString() === "";
  }
  function createReplayController(doc, autoplay) {
    function replay() {
      autoplay.playAll(doc.querySelectorAll("#qa audio"));
    }
    function onClick(e) {
      if (e.button !== 0 || !isBlankCardClick(doc, e.target)) return;
      replay();
    }
    function onKeyDown(e) {
      var _a;
      if (e.code !== "Numpad0" || e.ctrlKey || e.altKey || e.metaKey) return;
      const el = (
        /** @type {HTMLElement | null} */
        e.target
      );
      if (el && (((_a = el.closest) == null ? void 0 : _a.call(el, "input, textarea, select, [contenteditable]")) || el.isContentEditable)) return;
      e.preventDefault();
      if (e.repeat) return;
      replay();
    }
    function attach(target = (
      /** @type {Window} */
      doc.defaultView
    )) {
      target.addEventListener(
        "keydown",
        /** @type {EventListener} */
        onKeyDown,
        true
      );
      doc.addEventListener(
        "click",
        /** @type {EventListener} */
        onClick
      );
    }
    function detach(target = (
      /** @type {Window} */
      doc.defaultView
    )) {
      target.removeEventListener(
        "keydown",
        /** @type {EventListener} */
        onKeyDown,
        true
      );
      doc.removeEventListener(
        "click",
        /** @type {EventListener} */
        onClick
      );
    }
    return { attach, detach, onClick, onKeyDown, replay };
  }

  // src/speed.js
  function createSpeedController(doc, settings) {
    function apply() {
      const rate = settings.getSpeed();
      for (const audio of doc.querySelectorAll("audio")) {
        if (audio.defaultPlaybackRate !== rate) audio.defaultPlaybackRate = rate;
        if (audio.playbackRate !== rate) audio.playbackRate = rate;
      }
    }
    function onPlay(e) {
      const el = (
        /** @type {HTMLMediaElement | null} */
        e.target
      );
      if (!el || el.tagName !== "AUDIO") return;
      const rate = settings.getSpeed();
      if (el.playbackRate !== rate) el.playbackRate = rate;
    }
    function onKeyDown(e) {
      var _a;
      const up = e.key === "ArrowUp";
      const down = e.key === "ArrowDown";
      if (!up && !down) return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const el = (
        /** @type {HTMLElement | null} */
        e.target
      );
      if (el && (((_a = el.closest) == null ? void 0 : _a.call(el, "input, textarea, select, [contenteditable]")) || el.isContentEditable)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      settings.stepSpeed(up ? 1 : -1);
    }
    function attach(target = (
      /** @type {Window} */
      doc.defaultView
    )) {
      target.addEventListener(
        "keydown",
        /** @type {EventListener} */
        onKeyDown,
        true
      );
      doc.addEventListener("play", onPlay, true);
    }
    function detach(target = (
      /** @type {Window} */
      doc.defaultView
    )) {
      target.removeEventListener(
        "keydown",
        /** @type {EventListener} */
        onKeyDown,
        true
      );
      doc.removeEventListener("play", onPlay, true);
    }
    return { apply, attach, detach, onKeyDown };
  }

  // src/help.js
  var HELP_ID = "baw-help";
  var HELP_CLOSE_ID = "baw-help-close";
  var HELP_ITEMS = [
    ["\u7A7A\u767D\u9375", "\u986F\u793A\u7B54\u6848\uFF0F\u6309\u4E0B\u9078\u4E2D\u7684\u8A55\u5206"],
    ["\u2190 / \u2192", "\u5207\u63DB\u8A55\u5206\uFF08\u9810\u8A2D Good\uFF09"],
    ["\u2191 / \u2193", "\u52A0\u5FEB\uFF0F\u653E\u6162\u8A9E\u97F3\u901F\u5EA6"],
    ["\u6578\u5B57\u9375\u76E4 0", "\u4F9D\u5E8F\u91CD\u64AD\u6240\u6709\u97F3\u6A94"],
    ["\u9EDE\u64CA\u5361\u7247\u7A7A\u767D\u8655", "\u4F9D\u5E8F\u91CD\u64AD\u6240\u6709\u97F3\u6A94"],
    ["?", "\u986F\u793A\uFF0F\u96B1\u85CF\u6B64\u8AAA\u660E"],
    ["Esc", "\u95DC\u9589\u6B64\u8AAA\u660E"]
  ];
  function createHelp(doc, onChange = () => {
  }) {
    function card() {
      return doc.getElementById(HELP_ID);
    }
    function build() {
      const el = doc.createElement("div");
      el.id = HELP_ID;
      el.hidden = true;
      el.style.cssText = "position:fixed;right:8px;bottom:44px;z-index:2147483647;padding:8px 12px;font:13px/1.7 sans-serif;color:#111;background:#fff;border:1px solid #999;border-radius:6px;box-shadow:0 2px 8px rgba(0,0,0,.2);";
      const head = doc.createElement("div");
      head.style.cssText = "display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;";
      const title = doc.createElement("span");
      title.textContent = "\u64CD\u4F5C\u8AAA\u660E";
      title.style.cssText = "font-weight:bold;color:#111;";
      const close = doc.createElement("button");
      close.id = HELP_CLOSE_ID;
      close.type = "button";
      close.textContent = "\xD7";
      close.title = "\u95DC\u9589 (Esc)";
      close.setAttribute("aria-label", "\u95DC\u9589\u64CD\u4F5C\u8AAA\u660E");
      close.style.cssText = "margin-left:16px;padding:0 8px;font:18px/1.4 sans-serif;color:#111;background:transparent;border:1px solid transparent;border-radius:4px;cursor:pointer;";
      close.addEventListener("click", () => {
        hide();
        close.blur();
      });
      head.append(title, close);
      el.appendChild(head);
      const grid = doc.createElement("div");
      grid.style.cssText = "display:grid;grid-template-columns:max-content auto;gap:4px 12px;align-items:center;";
      for (const [key, text] of HELP_ITEMS) {
        const k = doc.createElement("span");
        k.textContent = key;
        k.style.cssText = "padding:1px 8px;font:13px/1.6 monospace;color:#111;background:#e8e8e8;border:1px solid #888;border-radius:4px;text-align:center;";
        const t = doc.createElement("span");
        t.textContent = text;
        t.style.cssText = "color:#111;";
        grid.append(k, t);
      }
      el.appendChild(grid);
      doc.body.appendChild(el);
      return el;
    }
    function ensure() {
      var _a;
      if (!doc.body) return null;
      return (_a = card()) != null ? _a : build();
    }
    function isOpen() {
      const el = card();
      return !!el && !el.hidden;
    }
    function toggle() {
      const el = ensure();
      if (el) el.hidden = !el.hidden;
      onChange();
    }
    function hide() {
      const el = card();
      if (el) el.hidden = true;
      onChange();
    }
    function onKeyDown(e) {
      var _a;
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const el = (
        /** @type {HTMLElement | null} */
        e.target
      );
      if (el && (((_a = el.closest) == null ? void 0 : _a.call(el, "input, textarea, select, [contenteditable]")) || el.isContentEditable)) return;
      if (e.key === "?") {
        e.preventDefault();
        if (!e.repeat) toggle();
      } else if (e.key === "Escape" && isOpen()) {
        e.preventDefault();
        hide();
      }
    }
    function attach(target = (
      /** @type {Window} */
      doc.defaultView
    )) {
      target.addEventListener(
        "keydown",
        /** @type {EventListener} */
        onKeyDown,
        true
      );
    }
    function detach(target = (
      /** @type {Window} */
      doc.defaultView
    )) {
      target.removeEventListener(
        "keydown",
        /** @type {EventListener} */
        onKeyDown,
        true
      );
    }
    return { ensure, toggle, hide, isOpen, onKeyDown, attach, detach };
  }

  // src/settings.js
  var LAYOUT_KEY = "baw-layout-enabled";
  var SPEED_KEY = "baw-speed";
  var SPEED_MIN = 0.5;
  var SPEED_MAX = 2;
  var SPEED_STEP = 0.25;
  function clampSpeed(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 1;
    const snapped = Math.round(n / SPEED_STEP) * SPEED_STEP;
    return Math.min(SPEED_MAX, Math.max(SPEED_MIN, snapped));
  }
  function createSettings(win) {
    const layoutListeners = /* @__PURE__ */ new Set();
    const speedListeners = /* @__PURE__ */ new Set();
    function readRaw(key) {
      var _a, _b;
      try {
        if (typeof win.GM_getValue === "function") {
          const v = win.GM_getValue(key, null);
          return v === null || v === void 0 ? null : String(v);
        }
        return (_b = (_a = win.localStorage) == null ? void 0 : _a.getItem(key)) != null ? _b : null;
      } catch (e) {
        return null;
      }
    }
    function writeRaw(key, value) {
      var _a;
      try {
        if (typeof win.GM_setValue === "function") win.GM_setValue(key, value);
        else (_a = win.localStorage) == null ? void 0 : _a.setItem(key, String(value));
      } catch (e) {
      }
    }
    const rawLayout = readRaw(LAYOUT_KEY);
    let layoutEnabled = rawLayout !== "false" && rawLayout !== "0";
    const rawSpeed = readRaw(SPEED_KEY);
    let speed = rawSpeed === null ? 1 : clampSpeed(rawSpeed);
    function setLayoutEnabled(value) {
      layoutEnabled = Boolean(value);
      writeRaw(LAYOUT_KEY, layoutEnabled);
      for (const fn of layoutListeners) fn(layoutEnabled);
    }
    function setSpeed(value) {
      const next = clampSpeed(value);
      if (next === speed) return;
      speed = next;
      writeRaw(SPEED_KEY, speed);
      for (const fn of speedListeners) fn(speed);
    }
    return {
      isLayoutEnabled: () => layoutEnabled,
      setLayoutEnabled,
      toggle: () => setLayoutEnabled(!layoutEnabled),
      /** @param {(enabled: boolean) => void} fn */
      onChange(fn) {
        layoutListeners.add(fn);
      },
      getSpeed: () => speed,
      setSpeed,
      /** @param {number} direction +1 faster, -1 slower */
      stepSpeed: (direction) => setSpeed(speed + direction * SPEED_STEP),
      /** @param {(speed: number) => void} fn */
      onSpeedChange(fn) {
        speedListeners.add(fn);
      }
    };
  }

  // src/toggle-ui.js
  var TOGGLE_ID = "baw-layout-toggle";
  var PANEL_ID = "baw-panel";
  var SPEED_LABEL_ID = "baw-speed-label";
  var HELP_TOGGLE_ID = "baw-help-toggle";
  var LAYOUT_CLASS = "baw-layout";
  var BUTTON_CSS = "padding:2px 8px;font:12px/1.6 sans-serif;border:1px solid #999;border-radius:4px;background:rgba(255,255,255,.85);color:#333;cursor:pointer;";
  function formatSpeed(speed) {
    return `${speed.toFixed(2).replace(/0$/, "")}x`;
  }
  function createToggleUi(doc, settings, opts = {}) {
    function makeButton(label, onClick, id) {
      const btn = doc.createElement("button");
      if (id) btn.id = id;
      btn.type = "button";
      btn.textContent = label;
      btn.style.cssText = BUTTON_CSS;
      btn.addEventListener("click", () => {
        onClick();
        btn.blur();
      });
      return btn;
    }
    function build() {
      const panel = doc.createElement("div");
      panel.id = PANEL_ID;
      panel.style.cssText = "position:fixed;right:8px;bottom:8px;z-index:2147483647;display:flex;gap:6px;align-items:center;opacity:.55;font:12px/1.6 sans-serif;color:#333;";
      panel.addEventListener("mouseenter", () => panel.style.opacity = "1");
      panel.addEventListener("mouseleave", () => panel.style.opacity = ".55");
      panel.appendChild(makeButton("", () => settings.toggle(), TOGGLE_ID));
      if (settings.stepSpeed && settings.getSpeed) {
        const wrap = doc.createElement("span");
        wrap.style.cssText = "display:inline-flex;gap:2px;align-items:center;";
        const label = doc.createElement("span");
        label.id = SPEED_LABEL_ID;
        label.style.cssText = "padding:2px 6px;border:1px solid #999;border-radius:4px;background:rgba(255,255,255,.85);";
        wrap.append(
          makeButton("\u2212", () => settings.stepSpeed(-1)),
          label,
          makeButton("\uFF0B", () => settings.stepSpeed(1))
        );
        wrap.firstChild.title = "\u653E\u6162\u64AD\u653E\u901F\u5EA6 (\u2193)";
        wrap.lastChild.title = "\u52A0\u5FEB\u64AD\u653E\u901F\u5EA6 (\u2191)";
        panel.appendChild(wrap);
      }
      if (opts.onHelp) {
        const help = makeButton("\uFF1F", () => opts.onHelp(), HELP_TOGGLE_ID);
        help.title = "\u64CD\u4F5C\u8AAA\u660E (?)";
        panel.appendChild(help);
      }
      doc.body.appendChild(panel);
      return panel;
    }
    function render(panel) {
      const toggle = panel.querySelector(`#${TOGGLE_ID}`);
      const on = settings.isLayoutEnabled();
      const text = `\u7248\u9762\uFF1A${on ? "\u958B" : "\u95DC"}`;
      if (toggle.textContent !== text) toggle.textContent = text;
      toggle.setAttribute("aria-pressed", String(on));
      toggle.title = "\u5207\u63DB\u7248\u9762\u8B8A\u66F4\uFF08\u8CBC\u9F4A\u8996\u7A97\u3001\u5DE6\u53F3\u4E26\u6392\uFF09";
      const helpBtn = panel.querySelector(`#${HELP_TOGGLE_ID}`);
      if (helpBtn && opts.isHelpOpen) helpBtn.setAttribute("aria-expanded", String(opts.isHelpOpen()));
      const label = panel.querySelector(`#${SPEED_LABEL_ID}`);
      if (label && settings.getSpeed) {
        const speedText = `\u901F\u5EA6 ${formatSpeed(settings.getSpeed())}`;
        if (label.textContent !== speedText) label.textContent = speedText;
      }
    }
    function ensure() {
      var _a;
      doc.documentElement.classList.toggle(LAYOUT_CLASS, settings.isLayoutEnabled());
      if (!doc.body) return null;
      const panel = (_a = doc.getElementById(PANEL_ID)) != null ? _a : build();
      render(panel);
      return doc.getElementById(TOGGLE_ID);
    }
    return { ensure };
  }

  // src/main.js
  function boot(win = globalThis) {
    const doc = win.document;
    injectStyle(win);
    const autoplay = createAutoplayController();
    autoplay.attachClickRetry(doc);
    const keyboard = createKeyboardController(doc);
    keyboard.attach(win);
    const replay = createReplayController(doc, autoplay);
    replay.attach(win);
    const animation = createAnimationController(doc);
    const settings = createSettings(win);
    const speed = createSpeedController(doc, settings);
    speed.attach(win);
    const help = createHelp(doc, () => toggleUi.ensure());
    help.attach(win);
    const toggleUi = createToggleUi(doc, settings, {
      onHelp: () => help.toggle(),
      isHelpOpen: help.isOpen
    });
    toggleUi.ensure();
    let lastCardCounts = null;
    function runProcess() {
      help.ensure();
      toggleUi.ensure();
      speed.apply();
      keyboard.sync();
      const layout = settings.isLayoutEnabled();
      const result = processCard({
        layout,
        root: doc,
        lastCardCounts,
        onNewCardAudios: (word, sentence) => autoplay.autoplayCard(word, sentence)
      });
      lastCardCounts = result.lastCardCounts;
      animation.update({ enabled: layout });
    }
    const { start } = bindQuizObserver(doc, runProcess);
    settings.onChange(() => runProcess());
    settings.onSpeedChange(() => runProcess());
    if (typeof win.GM_registerMenuCommand === "function") {
      win.GM_registerMenuCommand("\u5207\u63DB\u7248\u9762\u8B8A\u66F4 (Toggle layout)", () => settings.toggle());
      win.GM_registerMenuCommand("\u986F\u793A\uFF0F\u96B1\u85CF\u64CD\u4F5C\u8AAA\u660E (Help)", () => help.toggle());
      win.GM_registerMenuCommand("\u52A0\u5FEB\u64AD\u653E\u901F\u5EA6 (Faster)", () => settings.stepSpeed(1));
      win.GM_registerMenuCommand("\u653E\u6162\u64AD\u653E\u901F\u5EA6 (Slower)", () => settings.stepSpeed(-1));
      win.GM_registerMenuCommand("\u91CD\u8A2D\u64AD\u653E\u901F\u5EA6 (Reset speed)", () => settings.setSpeed(1));
    }
    if (doc.readyState === "loading") {
      doc.addEventListener("DOMContentLoaded", start);
    } else {
      start();
    }
    return { runProcess, autoplay, keyboard, animation, settings, replay, speed, help };
  }

  // src/entry.js
  boot();
})();

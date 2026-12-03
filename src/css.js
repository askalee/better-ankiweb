/** Viewport-fit and RWD layout styles for AnkiWeb Study. */
export const CSS = `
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

/**
 * Inject styles. Prefer GM_addStyle; otherwise append a <style> node.
 * @param {typeof globalThis & { GM_addStyle?: (css: string) => void }} [root=globalThis]
 */
export function injectStyle(root = globalThis) {
  if (typeof root.GM_addStyle === 'function') {
    root.GM_addStyle(CSS);
    return 'gm';
  }
  const doc = root.document;
  const style = doc.createElement('style');
  style.textContent = CSS;
  doc.documentElement.appendChild(style);
  return 'style';
}

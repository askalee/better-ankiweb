/**
 * Bind a stable "#quiz changed → disconnect → process → observe again" loop.
 * Disconnect before processing so our own DOM moves do not re-enter forever.
 * @param {ParentNode} root
 * @param {() => void} process
 * @param {{ createObserver?: typeof MutationObserver }} [deps]
 */
export function bindQuizObserver(root, process, deps = {}) {
  const Observer = deps.createObserver ?? MutationObserver;

  /** @type {MutationObserver} */
  const observer = new Observer(() => {
    observer.disconnect();
    process();
    observe();
  });

  function observe() {
    const target = root.querySelector('#quiz') || root.querySelector('body') || root;
    observer.observe(/** @type {Node} */ (target), {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }

  function start() {
    process();
    observe();
  }

  return { observer, observe, start };
}

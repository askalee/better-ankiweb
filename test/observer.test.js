import { describe, expect, it, vi } from 'vitest';
import { bindQuizObserver } from '../src/observer.js';

describe('bindQuizObserver', () => {
  it('calls process once on start, then watches #quiz', () => {
    document.body.innerHTML = '<div id="quiz"><div id="qa"></div></div>';
    const process = vi.fn();
    const { observer, start } = bindQuizObserver(document, process);

    start();
    expect(process).toHaveBeenCalledTimes(1);

    // Simulate a mutation: disconnect → process → observe again
    document.querySelector('#qa').textContent = 'changed';
    // jsdom MutationObserver is async
    return vi.waitFor(() => {
      expect(process.mock.calls.length).toBeGreaterThanOrEqual(2);
    }).finally(() => {
      observer.disconnect();
    });
  });

  it('falls back to body when #quiz is missing', () => {
    document.body.innerHTML = '<main><p>x</p></main>';
    const process = vi.fn();
    const { observer, start } = bindQuizObserver(document, process);
    start();
    expect(process).toHaveBeenCalledTimes(1);
    observer.disconnect();
  });
});

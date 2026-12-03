import { describe, expect, it, vi } from 'vitest';
import { bindQuizObserver } from '../src/observer.js';

describe('bindQuizObserver', () => {
  it('calls process once on start, then watches the page', () => {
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

  it('keeps processing after #quiz is replaced (client-side route change)', async () => {
    document.body.innerHTML = '<div id="quiz"><div id="qa"></div></div>';
    const process = vi.fn();
    const { observer, start } = bindQuizObserver(document, process);
    start();

    // Leave to another route and come back: AnkiWeb destroys and re-creates #quiz.
    document.body.innerHTML = '<div id="options"></div>';
    await vi.waitFor(() => expect(process.mock.calls.length).toBeGreaterThanOrEqual(2));
    document.body.innerHTML = '<div id="quiz"><div id="qa"></div></div>';
    await vi.waitFor(() => expect(process.mock.calls.length).toBeGreaterThanOrEqual(3));

    const before = process.mock.calls.length;
    document.querySelector('#qa').textContent = 'new card';
    await vi.waitFor(() => expect(process.mock.calls.length).toBeGreaterThan(before));
    observer.disconnect();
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

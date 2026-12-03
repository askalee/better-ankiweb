import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createReplayController } from '../src/replay.js';

describe('createReplayController', () => {
  let autoplay;
  let replay;

  beforeEach(() => {
    document.body.innerHTML = `
      <div id="outside">outside</div>
      <div id="qa_box"><div id="qa">
        <p id="text">hello <span id="span">word</span></p>
        <a id="link" href="#">link</a><img id="img" src="a.jpg">
        <audio id="a1"></audio><audio id="a2"></audio>
      </div></div>
      <div id="ansarea"><button id="btn">Show Answer</button></div>
      <input id="field">`;
    autoplay = { playAll: vi.fn() };
    replay = createReplayController(document, autoplay);
    replay.attach(window);
  });

  afterEach(() => {
    replay.detach(window);
    window.getSelection()?.removeAllRanges();
  });

  const click = (sel) =>
    document.querySelector(sel).dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 }));
  const key = (init, target = document.body) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));

  it('plays all card audios in DOM order when blank card space is clicked', () => {
    for (const sel of ['#qa_box', '#qa', '#text', '#span']) {
      autoplay.playAll.mockClear();
      click(sel);
      expect(autoplay.playAll).toHaveBeenCalledTimes(1);
      expect([...autoplay.playAll.mock.calls[0][0]].map((a) => a.id)).toEqual(['a1', 'a2']);
    }
  });

  it('ignores interactive elements, images, audio and anything outside the card area', () => {
    for (const sel of ['#link', '#img', '#a1', '#btn', '#outside', '#field']) click(sel);
    expect(autoplay.playAll).not.toHaveBeenCalled();
  });

  it('ignores clicks while text is selected', () => {
    const range = document.createRange();
    range.selectNodeContents(document.getElementById('text'));
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
    click('#text');
    expect(autoplay.playAll).not.toHaveBeenCalled();
  });

  it('plays on numeric keypad 0 only', () => {
    const e = key({ code: 'Numpad0', key: '0' });
    expect(e).toBe(false); // preventDefault was called
    expect(autoplay.playAll).toHaveBeenCalledTimes(1);

    key({ code: 'Digit0', key: '0' });
    expect(autoplay.playAll).toHaveBeenCalledTimes(1);
  });

  it('ignores modifiers, key repeat and editable targets', () => {
    key({ code: 'Numpad0', ctrlKey: true });
    key({ code: 'Numpad0', altKey: true });
    key({ code: 'Numpad0', metaKey: true });
    key({ code: 'Numpad0', repeat: true });
    key({ code: 'Numpad0' }, document.getElementById('field'));
    expect(autoplay.playAll).not.toHaveBeenCalled();
  });

  it('stops reacting after detach', () => {
    replay.detach(window);
    click('#text');
    key({ code: 'Numpad0' });
    expect(autoplay.playAll).not.toHaveBeenCalled();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSettings } from '../src/settings.js';
import { createSpeedController } from '../src/speed.js';

describe('createSpeedController', () => {
  let settings;
  let speed;

  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = '<audio id="a"></audio><audio id="b"></audio><input id="field">';
    settings = createSettings(window);
    speed = createSpeedController(document, settings);
    speed.attach(window);
  });

  afterEach(() => speed.detach(window));

  const key = (init, target = document.body) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
  const rates = () =>
    [...document.querySelectorAll('audio')].map((a) => [a.playbackRate, a.defaultPlaybackRate]);

  it('apply() sets playbackRate and defaultPlaybackRate on every audio', () => {
    settings.setSpeed(1.5);
    speed.apply();
    expect(rates()).toEqual([[1.5, 1.5], [1.5, 1.5]]);
  });

  it('re-applies on a play event (capture), e.g. for a late or manually played audio', () => {
    settings.setSpeed(1.25);
    const a = document.getElementById('a');
    a.playbackRate = 1;
    a.dispatchEvent(new Event('play')); // does not bubble
    expect(a.playbackRate).toBe(1.25);
  });

  it('ArrowUp / ArrowDown change the speed and are swallowed', () => {
    const up = key({ key: 'ArrowUp' });
    expect(up).toBe(false);
    expect(settings.getSpeed()).toBe(1.25);
    key({ key: 'ArrowDown' });
    key({ key: 'ArrowDown' });
    expect(settings.getSpeed()).toBe(0.75);
  });

  it('keeps stepping on key repeat, stopping at the limit', () => {
    for (let i = 0; i < 8; i++) key({ key: 'ArrowUp', repeat: true });
    expect(settings.getSpeed()).toBe(2);
  });

  it('ignores modifiers and editable targets', () => {
    key({ key: 'ArrowUp', ctrlKey: true });
    key({ key: 'ArrowUp', altKey: true });
    key({ key: 'ArrowUp', metaKey: true });
    key({ key: 'ArrowUp' }, document.getElementById('field'));
    expect(settings.getSpeed()).toBe(1);
  });

  it('stops reacting after detach', () => {
    speed.detach(window);
    key({ key: 'ArrowUp' });
    expect(settings.getSpeed()).toBe(1);
  });
});

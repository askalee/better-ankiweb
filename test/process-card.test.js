import { describe, expect, it, vi } from 'vitest';
import {
  detectNewCard,
  processCard,
  restoreQaLayout,
  readCardCounts,
  reorganizeQaLayout,
  scrollToAnswerIfNeeded,
} from '../src/process-card.js';

function mountStudyDom({
  counts = '20 + 0 + 30',
  qaHtml = '<img src="a.jpg"><span>word</span>',
  withQaBox = true,
} = {}) {
  document.body.innerHTML = `
    <div id="quiz">
      <div class="float-end">${counts}</div>
      ${withQaBox ? '<div id="qa_box">' : ''}
        <div id="qa">${qaHtml}</div>
      ${withQaBox ? '</div>' : ''}
    </div>
  `;
  return {
    qa: document.querySelector('#qa'),
    qaBox: document.querySelector('#qa_box'),
    countsEl: document.querySelector('.float-end'),
  };
}

describe('readCardCounts / detectNewCard', () => {
  it('reads the .float-end count text', () => {
    mountStudyDom({ counts: '1 + 2 + 3' });
    expect(readCardCounts(document)).toBe('1 + 2 + 3');
  });

  it('returns null when the counts element is missing', () => {
    document.body.innerHTML = '<div id="quiz"></div>';
    expect(readCardCounts(document)).toBeNull();
  });

  it('treats a count change as a new card', () => {
    expect(detectNewCard('1 + 0 + 1', null)).toEqual({
      isNewCard: true,
      nextLastCardCounts: '1 + 0 + 1',
    });
    expect(detectNewCard('1 + 0 + 1', '1 + 0 + 1')).toEqual({
      isNewCard: false,
      nextLastCardCounts: '1 + 0 + 1',
    });
    expect(detectNewCard('2 + 0 + 0', '1 + 0 + 1')).toEqual({
      isNewCard: true,
      nextLastCardCounts: '2 + 0 + 0',
    });
  });

  it('does not treat null counts as a new card, and keeps the previous value', () => {
    expect(detectNewCard(null, '1 + 0 + 1')).toEqual({
      isNewCard: false,
      nextLastCardCounts: '1 + 0 + 1',
    });
  });
});

describe('reorganizeQaLayout', () => {
  it('moves non-image content into .rwd-text-col and appends it last', () => {
    const { qa } = mountStudyDom({
      qaHtml: '<img src="pic.png">hello<span>world</span>',
    });

    const changed = reorganizeQaLayout(qa);
    expect(changed).toBe(true);

    const children = Array.from(qa.children);
    expect(children[0].tagName).toBe('IMG');
    expect(children[1].className).toBe('rwd-text-col');
    expect(children[1].textContent).toBe('helloworld');
    expect(children[1].querySelector('span')?.textContent).toBe('world');
  });

  it('is a no-op when already organized (avoids observer loops)', () => {
    const { qa } = mountStudyDom({
      qaHtml: '<img src="pic.png"><div class="rwd-text-col"><span>word</span></div>',
    });

    expect(reorganizeQaLayout(qa)).toBe(false);
    expect(reorganizeQaLayout(qa)).toBe(false);
  });

  it('sweeps nodes appended after "show answer" into the text column', () => {
    const { qa } = mountStudyDom({
      qaHtml: '<img src="pic.png"><div class="rwd-text-col"><span>front</span></div>',
    });
    expect(reorganizeQaLayout(qa)).toBe(false);

    const hr = document.createElement('hr');
    hr.id = 'answer';
    qa.appendChild(hr);
    const back = document.createElement('div');
    back.textContent = 'back';
    qa.appendChild(back);

    expect(reorganizeQaLayout(qa)).toBe(true);
    const wrapper = qa.querySelector(':scope > .rwd-text-col');
    expect(wrapper.querySelector('#answer')).toBe(hr);
    expect(wrapper.textContent).toContain('back');
    expect(qa.lastChild).toBe(wrapper);
  });
});

describe('scrollToAnswerIfNeeded', () => {
  it('marks #answer and schedules a scroll-to-bottom on first sight', () => {
    const { qa, qaBox } = mountStudyDom({
      qaHtml: '<img src="a.jpg"><div class="rwd-text-col"><hr id="answer"><div>ans</div></div>',
    });
    Object.defineProperty(qaBox, 'scrollHeight', { value: 999, configurable: true });

    const scheduled = [];
    const triggered = scrollToAnswerIfNeeded(qa, document, {
      schedule: (fn) => scheduled.push(fn),
    });

    expect(triggered).toBe(true);
    expect(qa.querySelector('#answer').dataset.rwdScrolled).toBe('1');
    expect(scheduled).toHaveLength(1);
    scheduled[0]();
    expect(qaBox.scrollTop).toBe(999);
  });

  it('does not scroll the same answer twice', () => {
    const { qa } = mountStudyDom({
      qaHtml: '<div class="rwd-text-col"><hr id="answer" data-rwd-scrolled="1"></div>',
    });
    expect(scrollToAnswerIfNeeded(qa, document)).toBe(false);
  });
});

describe('processCard', () => {
  it('invokes audio callback on a new card (1st=word, 2nd=sentence)', () => {
    mountStudyDom({
      counts: '5 + 0 + 10',
      qaHtml: `
        <img src="a.jpg">
        <audio src="word.mp3"></audio>
        <audio src="sentence.mp3"></audio>
        <span>term</span>
      `,
    });

    const onNewCardAudios = vi.fn();
    const first = processCard({
      root: document,
      lastCardCounts: null,
      onNewCardAudios,
    });

    expect(first.isNewCard).toBe(true);
    expect(first.lastCardCounts).toBe('5 + 0 + 10');
    expect(onNewCardAudios).toHaveBeenCalledTimes(1);
    expect(onNewCardAudios.mock.calls[0][0].getAttribute('src')).toBe('word.mp3');
    expect(onNewCardAudios.mock.calls[0][1].getAttribute('src')).toBe('sentence.mp3');

    // Same counts again → not a new card
    const second = processCard({
      root: document,
      lastCardCounts: first.lastCardCounts,
      onNewCardAudios,
    });
    expect(second.isNewCard).toBe(false);
    expect(onNewCardAudios).toHaveBeenCalledTimes(1);
  });

  it('skips safely when #qa is missing', () => {
    document.body.innerHTML = '<div id="quiz"></div>';
    expect(
      processCard({ root: document, lastCardCounts: null })
    ).toEqual({ changed: false, lastCardCounts: null, isNewCard: false });
  });

  it('layout:false leaves the DOM alone but still reports new cards and plays audio', () => {
    mountStudyDom({ counts: '1 + 0 + 2', qaHtml: '<audio src="w.mp3"></audio><span>t</span>' });
    const onNewCardAudios = vi.fn();
    const res = processCard({ root: document, lastCardCounts: null, layout: false, onNewCardAudios });
    expect(document.querySelector('.rwd-text-col')).toBeNull();
    expect(res.isNewCard).toBe(true);
    expect(onNewCardAudios).toHaveBeenCalledTimes(1);
  });

  it('layout:false restores a reorganized card; layout:true reorganizes again', () => {
    const { qa } = mountStudyDom({ qaHtml: '<img src="a.jpg"><p>one</p><p>two</p>' });
    processCard({ root: document, lastCardCounts: null });
    expect(qa.querySelector('.rwd-text-col')).not.toBeNull();

    const res = processCard({ root: document, lastCardCounts: null, layout: false });
    expect(res.changed).toBe(true);
    expect(qa.querySelector('.rwd-text-col')).toBeNull();
    expect(qa.textContent).toBe('onetwo');
    expect(Array.from(qa.children).map((n) => n.tagName)).toEqual(['IMG', 'P', 'P']);

    processCard({ root: document, lastCardCounts: null, layout: true });
    expect(qa.querySelector('.rwd-text-col')).not.toBeNull();
  });

  it('restoreQaLayout does nothing when there is no wrapper', () => {
    const { qa } = mountStudyDom({ qaHtml: '<p>x</p>' });
    expect(restoreQaLayout(qa)).toBe(false);
  });
});

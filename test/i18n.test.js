import { describe, expect, it } from 'vitest';
import { createI18n, createTranslator, MESSAGES, resolveLocale } from '../src/i18n.js';

describe('resolveLocale', () => {
  it.each([
    ['zh-TW', 'zh-TW'],
    ['zh-HK', 'zh-TW'],
    ['zh-Hant-TW', 'zh-TW'],
    ['zh', 'zh-TW'],
    ['zh-CN', 'zh-CN'],
    ['zh-SG', 'zh-CN'],
    ['zh-Hans', 'zh-CN'],
    ['ja-JP', 'ja'],
    ['en-US', 'en'],
    ['fr', 'en'],
    ['', 'en'],
    [undefined, 'en'],
  ])('%s -> %s', (lang, expected) => {
    expect(resolveLocale(lang)).toBe(expected);
  });
});

describe('messages', () => {
  it('every locale has exactly the English key set', () => {
    const keys = Object.keys(MESSAGES.en).sort();
    for (const [locale, table] of Object.entries(MESSAGES)) {
      expect(Object.keys(table).sort(), locale).toEqual(keys);
    }
  });

  it('keeps the {speed} placeholder in every locale', () => {
    for (const table of Object.values(MESSAGES)) expect(table.speedLabel).toContain('{speed}');
  });
});

describe('translator', () => {
  it('interpolates params and falls back to English, then the key', () => {
    expect(createTranslator('en')('speedLabel', { speed: '1.5x' })).toBe('Speed 1.5x');
    expect(createTranslator('xx')('layoutOn')).toBe('Layout: On');
    expect(createTranslator('en')('nope')).toBe('nope');
  });

  it('createI18n prefers navigator.languages[0]', () => {
    const win = { navigator: { languages: ['ja-JP', 'en'], language: 'en-US' } };
    expect(createI18n(win).locale).toBe('ja');
    expect(createI18n({ navigator: { language: 'zh-CN' } }).locale).toBe('zh-CN');
  });
});

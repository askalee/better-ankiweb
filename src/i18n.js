/** @typedef {Record<string, string>} Messages */

/** @type {Record<string, Messages>} */
export const MESSAGES = {
  en: {
    layoutOn: 'Layout: On',
    layoutOff: 'Layout: Off',
    layoutTitle: 'Toggle layout changes (fit viewport, side by side)',
    speedLabel: 'Speed {speed}',
    slowerTitle: 'Slower (↓)',
    fasterTitle: 'Faster (↑)',
    helpTitle: 'Help (?)',
    helpHeading: 'Help',
    helpClose: 'Close (Esc)',
    helpCloseAria: 'Close help',
    menuToggleLayout: 'Toggle layout changes',
    menuHelp: 'Show / hide help',
    menuFaster: 'Faster playback',
    menuSlower: 'Slower playback',
    menuResetSpeed: 'Reset playback speed',
    'key.space': 'Space',
    'key.arrows': '← / →',
    'key.updown': '↑ / ↓',
    'key.numpad0': 'Numpad 0',
    'key.clickBlank': 'Click blank card area',
    'key.question': '?',
    'key.esc': 'Esc',
    'desc.space': 'Show answer / press the selected rating',
    'desc.arrows': 'Change rating (default: Good)',
    'desc.updown': 'Faster / slower audio',
    'desc.numpad0': 'Replay all audio in order',
    'desc.clickBlank': 'Replay all audio in order',
    'desc.question': 'Show / hide this help',
    'desc.esc': 'Close this help',
  },
  'zh-TW': {
    layoutOn: '版面：開',
    layoutOff: '版面：關',
    layoutTitle: '切換版面變更（貼齊視窗、左右並排）',
    speedLabel: '速度 {speed}',
    slowerTitle: '放慢播放速度 (↓)',
    fasterTitle: '加快播放速度 (↑)',
    helpTitle: '操作說明 (?)',
    helpHeading: '操作說明',
    helpClose: '關閉 (Esc)',
    helpCloseAria: '關閉操作說明',
    menuToggleLayout: '切換版面變更',
    menuHelp: '顯示／隱藏操作說明',
    menuFaster: '加快播放速度',
    menuSlower: '放慢播放速度',
    menuResetSpeed: '重設播放速度',
    'key.space': '空白鍵',
    'key.arrows': '← / →',
    'key.updown': '↑ / ↓',
    'key.numpad0': '數字鍵盤 0',
    'key.clickBlank': '點擊卡片空白處',
    'key.question': '?',
    'key.esc': 'Esc',
    'desc.space': '顯示答案／按下選中的評分',
    'desc.arrows': '切換評分（預設 Good）',
    'desc.updown': '加快／放慢語音速度',
    'desc.numpad0': '依序重播所有音檔',
    'desc.clickBlank': '依序重播所有音檔',
    'desc.question': '顯示／隱藏此說明',
    'desc.esc': '關閉此說明',
  },
  'zh-CN': {
    layoutOn: '版面：开',
    layoutOff: '版面：关',
    layoutTitle: '切换版面变更（贴合窗口、左右并排）',
    speedLabel: '速度 {speed}',
    slowerTitle: '放慢播放速度 (↓)',
    fasterTitle: '加快播放速度 (↑)',
    helpTitle: '操作说明 (?)',
    helpHeading: '操作说明',
    helpClose: '关闭 (Esc)',
    helpCloseAria: '关闭操作说明',
    menuToggleLayout: '切换版面变更',
    menuHelp: '显示／隐藏操作说明',
    menuFaster: '加快播放速度',
    menuSlower: '放慢播放速度',
    menuResetSpeed: '重置播放速度',
    'key.space': '空格键',
    'key.arrows': '← / →',
    'key.updown': '↑ / ↓',
    'key.numpad0': '数字键盘 0',
    'key.clickBlank': '点击卡片空白处',
    'key.question': '?',
    'key.esc': 'Esc',
    'desc.space': '显示答案／按下选中的评分',
    'desc.arrows': '切换评分（默认 Good）',
    'desc.updown': '加快／放慢语音速度',
    'desc.numpad0': '依次重播所有音频',
    'desc.clickBlank': '依次重播所有音频',
    'desc.question': '显示／隐藏此说明',
    'desc.esc': '关闭此说明',
  },
  ja: {
    layoutOn: 'レイアウト：オン',
    layoutOff: 'レイアウト：オフ',
    layoutTitle: 'レイアウト変更の切り替え（画面に合わせる・左右に並べる）',
    speedLabel: '速度 {speed}',
    slowerTitle: '再生を遅くする (↓)',
    fasterTitle: '再生を速くする (↑)',
    helpTitle: '操作説明 (?)',
    helpHeading: '操作説明',
    helpClose: '閉じる (Esc)',
    helpCloseAria: '操作説明を閉じる',
    menuToggleLayout: 'レイアウト変更を切り替え',
    menuHelp: '操作説明を表示／非表示',
    menuFaster: '再生を速くする',
    menuSlower: '再生を遅くする',
    menuResetSpeed: '再生速度をリセット',
    'key.space': 'スペースキー',
    'key.arrows': '← / →',
    'key.updown': '↑ / ↓',
    'key.numpad0': 'テンキー 0',
    'key.clickBlank': 'カードの空白をクリック',
    'key.question': '?',
    'key.esc': 'Esc',
    'desc.space': '答えを表示／選択中の評価を押す',
    'desc.arrows': '評価を切り替え（初期値: Good）',
    'desc.updown': '音声を速く／遅く',
    'desc.numpad0': 'すべての音声を順に再生',
    'desc.clickBlank': 'すべての音声を順に再生',
    'desc.question': 'この説明を表示／非表示',
    'desc.esc': 'この説明を閉じる',
  },
};

/** @param {string | null | undefined} lang BCP 47 tag, e.g. "zh-Hant-TW" */
export function resolveLocale(lang) {
  const tag = String(lang ?? '').toLowerCase();
  if (tag.startsWith('ja')) return 'ja';
  if (tag.startsWith('zh')) {
    return /^zh-(cn|sg|hans)/.test(tag) ? 'zh-CN' : 'zh-TW';
  }
  return 'en';
}

/**
 * @param {string} locale
 * @returns {(key: string, params?: Record<string, string | number>) => string}
 */
export function createTranslator(locale) {
  const table = MESSAGES[locale] ?? MESSAGES.en;
  return (key, params = {}) => {
    const text = table[key] ?? MESSAGES.en[key] ?? key;
    return text.replace(/\{(\w+)\}/g, (m, name) => (name in params ? String(params[name]) : m));
  };
}

/** Pick the UI language from the browser. @param {Window} win */
export function createI18n(win) {
  const nav = win.navigator;
  const locale = resolveLocale(nav?.languages?.[0] ?? nav?.language);
  return { locale, t: createTranslator(locale) };
}

/** Default translator keeps the previous (Traditional Chinese) wording. */
export const defaultT = createTranslator('zh-TW');

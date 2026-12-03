# better-ankiweb

**English** | [繁體中文](./README.zh-TW.md)

Tampermonkey userscript that fits the [AnkiWeb](https://ankiuser.net/study) study page into the viewport, lays out image and text side by side on wide screens, and autoplays pronunciation on new cards.

## Install (Tampermonkey)

1. Install [Tampermonkey](https://www.tampermonkey.net/) first
2. Click the link below to install the script:

**[Install](https://www.tampermonkey.net/script_installation.php#url=https://raw.githubusercontent.com/askalee/better-ankiweb/main/ankiweb-study-fit-viewport.user.js)**

Or open the raw file directly (Tampermonkey detects `.user.js` and prompts to install):

```text
https://raw.githubusercontent.com/askalee/better-ankiweb/main/ankiweb-study-fit-viewport.user.js
```

`@downloadURL` / `@updateURL` are set, so Tampermonkey will check for updates after you push a new version.

## Features

- Study area fills the viewport (no full-page scroll)
- Wide screens (≥900px): image on the left, text/audio on the right
- Narrow screens: text on top, image centered below
- After revealing the answer, auto-scroll `#qa_box` to the bottom
- On a new card, autoplay word audio then sentence audio
- If the browser blocks autoplay, the first click on the page retries playback
- Keyboard control that does not depend on DOM focus (clicking elsewhere on the page no longer breaks it):
  - `Space` presses the highlighted button: "Show Answer" on the question side, the selected rating on the answer side
  - The selected rating is highlighted (orange) and defaults to "Good"; `←` / `→` move it (no wrap-around)
  - The selection returns to "Good" on every new card
- Replay all audio on the card, in order: click blank space in the card area (not links, buttons, images or selected text) or press numpad `0`. Triggering again restarts from the first audio
- Audio playback speed 0.5x–2.0x in 0.25 steps (pitch preserved): `↑` faster, `↓` slower (these keys no longer scroll the card area), or use the −/＋ buttons in the bottom-right panel or the Tampermonkey menu. Applies to autoplay, replay and manual play, and is remembered
- Help card (hidden by default): click the "？" button in the bottom-right panel or press `?` to list all keyboard/mouse operations; `Esc` closes it
- UI language follows the browser automatically (Traditional Chinese, Simplified Chinese, English, Japanese; anything else shows English)
- Layout switch: a small "版面：開/關" button (bottom-right) and a Tampermonkey menu command turn all layout changes (and the animations that depend on them) on or off instantly; the choice is remembered. Keyboard control and autoplay stay active either way
- Lightweight animations: the answer fades in and rises slightly when revealed (160ms), and a new card slides in from the right with a slight scale-up (240ms), and the answer buttons fade in. Only `transform` and `opacity` are animated with CSS keyframes, and nothing is animated when the system asks for reduced motion

## Development

```bash
npm install
npm test          # unit tests
npm run build     # emit ankiweb-study-fit-viewport.user.js
```

### Layout

| Path | Description |
| --- | --- |
| `src/` | Testable source modules |
| `test/` | Vitest unit tests |
| `ankiweb-study-fit-viewport.user.js` | Built artifact for Tampermonkey install/update |
| `scripts/build.mjs` | Bundle + write UserScript header |

### Publishing an update

1. Bump `version` in `package.json` (required — Tampermonkey only updates when `@version` changes)
2. Commit and push to `main`
3. GitHub Actions runs tests, rebuilds `ankiweb-study-fit-viewport.user.js`, and commits it back if needed

Local `npm run build` is still useful while developing or for pull requests (CI fails PRs when the committed artifact is stale).

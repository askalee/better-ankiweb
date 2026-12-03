# better-ankiweb

[English](./README.md) | **繁體中文**

Tampermonkey userscript：讓 [AnkiWeb](https://ankiuser.net/study) 複習頁完整嵌入視窗，寬螢幕左右並排，並在新卡片出現時自動播放發音。

## 安裝（Tampermonkey）

1. 先安裝 [Tampermonkey](https://www.tampermonkey.net/)
2. 點下方連結安裝腳本：

**[一鍵安裝](https://www.tampermonkey.net/script_installation.php#url=https://raw.githubusercontent.com/askalee/better-ankiweb/main/ankiweb-study-fit-viewport.user.js)**

或直接開啟 raw 檔（Tampermonkey 會偵測 `.user.js` 並提示安裝）：

```text
https://raw.githubusercontent.com/askalee/better-ankiweb/main/ankiweb-study-fit-viewport.user.js
```

腳本已設定 `@downloadURL` / `@updateURL`，推送新版本後 Tampermonkey 會自動檢查更新。

## 功能

- 複習區高度貼齊視窗，避免整頁捲動
- 寬螢幕（≥900px）：圖片靠左、文字／發音靠右
- 窄螢幕：文字在上、圖片置中在下
- 顯示答案後自動捲到 `#qa_box` 底部
- 換卡時依序自動播放「單字發音 → 例句發音」
- 若被瀏覽器自動播放政策擋住，第一次點擊頁面後會補播
- 不依賴 DOM focus 的鍵盤操作（用滑鼠點頁面其他地方也不會失效）：
  - `空白鍵` 按下目前高亮的按鈕：題目面為「Show Answer」，答案面為選中的評分
  - 選中的評分會以橘色高亮，預設為「Good」；`←` / `→` 切換（不環繞）
  - 每次換卡後選項都會回到「Good」
- 依序重播卡片上所有音檔：點擊卡片區空白處（連結、按鈕、圖片、選取文字不算）或按數字鍵盤 `0`；播放中再觸發會從第一個重新播放
- 語音播放速度 0.5x–2.0x，每次 0.25（保持音高）：`↑` 加快、`↓` 放慢（這兩個鍵不再捲動卡片區），也可用右下角面板的 −／＋ 或 Tampermonkey 選單；套用於自動播放、重播與手動播放，並會被記住
- 操作說明（預設隱藏）：點右下角面板的「？」或按 `?` 展開所有鍵盤／滑鼠操作一覽，`Esc` 收合
- 介面語言依瀏覽器自動切換（繁體中文、簡體中文、英文、日文；其他語言顯示英文）
- 版面開關：右下角的小按鈕「版面：開／關」與 Tampermonkey 選單指令可即時開關所有版面變更（連同依賴版面的動畫），選擇會被記住；關閉時鍵盤操作與自動播放仍然有效
- 輕量動畫：顯示答案時答案區淡入並微微上滑（160ms），換卡時新卡由右側滑入並微微放大（240ms），評分按鈕區同步淡入。只用 CSS keyframes 動 `transform` 與 `opacity`，系統開啟「減少動態效果」時完全不播放

## 開發

```bash
npm install
npm test          # 單元測試
npm run build     # 產出 ankiweb-study-fit-viewport.user.js
```

### 目錄

| 路徑 | 說明 |
| --- | --- |
| `src/` | 可測試的原始碼模組 |
| `test/` | Vitest 單元測試 |
| `ankiweb-study-fit-viewport.user.js` | 建置產出、供 Tampermonkey 安裝／更新 |
| `scripts/build.mjs` | 打包並寫入 UserScript header |

### 發佈更新

1. 修改 `package.json` 的 `version`（必做——Tampermonkey 只在 `@version` 變更時才更新）
2. 提交並 push 到 `main`
3. GitHub Actions 會跑測試、重建 `ankiweb-study-fit-viewport.user.js`，有差異就自動 commit 回去

本地仍可跑 `npm run build` 方便開發；開 PR 時若產出檔過期，CI 會失敗。

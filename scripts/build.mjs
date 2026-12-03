import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const outFile = join(root, 'ankiweb-study-fit-viewport.user.js');

const rawBase =
  'https://raw.githubusercontent.com/askalee/better-ankiweb/main/ankiweb-study-fit-viewport.user.js';

const header = `// ==UserScript==
// @name         AnkiWeb Study - Fit to Viewport (RWD)
// @namespace    local.ankiweb.fit-viewport
// @version      ${pkg.version}
// @description  Fit AnkiWeb study into the viewport; side-by-side image/text on wide screens; auto-scroll after reveal; autoplay word then sentence audio; fixes missed card-change detection/autoplay; focus-independent Space and Left/Right keyboard control of the answer buttons; lightweight flip and card-change animations; on/off switch for the layout changes; click blank card space or press numpad 0 to replay all audio in order; audio playback speed (Up/Down keys, panel, menu)
// @author       askalee
// @match        https://ankiuser.net/study*
// @run-at       document-start
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @downloadURL  ${rawBase}
// @updateURL    ${rawBase}
// ==/UserScript==
`;

const result = await build({
  entryPoints: [join(root, 'src/entry.js')],
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: ['es2018'],
  legalComments: 'none',
});

const code = result.outputFiles[0].text;
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, `${header}\n${code}`);
console.log(`Built ${outFile} (v${pkg.version})`);

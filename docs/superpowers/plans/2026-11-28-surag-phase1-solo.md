# «Сүрэг» 1-р шат (ганцаарчилсан тоглоом + рекорд) — хэрэгжүүлэх төлөвлөгөө

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Usions дотор шууд тоглогддог, мал сүрэг + улирал/зуд механиктай, рекордын системтэй монгол блок-пазлыг GitHub болон Usions дээр гаргах.

**Architecture:** Цэвэр логик модулиуд (`rng`, `pieces`, `board`, `scoring`, `seasons`, `generator`, `game`, `layout`) нь DOM-гүй, `node --test`-ээр шалгагдана. Тэдгээрийн дээр Canvas рендер, pointer input, Usions холболтын давхарга (`platform`), үр дүнгийн DOM дэлгэц сууна. Build алхам байхгүй — `game/` хавтас нь шууд хостлогдох статик сайт.

**Tech Stack:** Vanilla JS (ES modules), Canvas 2D, Web Audio, Node 24 `node --test`, Usions SDK (`https://usions.com/usion-sdk.js`), GitHub Pages (Actions) → Usions Service Creator (Static hosting link).

**Spec:** `docs/superpowers/specs/2026-11-28-surag-block-puzzle-design.md`

**Хамрах хүрээ:** Спекийн 1–7, 9–12-р хэсэг. 8-р хэсэг (Найзтайгаа уралдаан) — 1-р шат гарсны дараа тусдаа төлөвлөгөө.

## Global Constraints

- Build алхамгүй; `game/` доторх файлууд шууд үйлчлэгдэнэ. Гадны CDN зөвхөн `https://usions.com/usion-sdk.js`.
- SDK-г `game/index.html` дотор **нөхцөлтэй** ачаална: `window.Usion` байхгүй бол л `<script src="https://usions.com/usion-sdk.js">` нэмнэ (Usions hosting SDK-г өөрөө inject хийдэг, GitHub Pages хийдэггүй).
- Зөвхөн бодит SDK аргууд: `Usion.init`, `Usion.getLanguage`, `Usion.getTheme`, `Usion.getLaunchParams`, `Usion.storage.get/set/remove`, `Usion.leaderboard.submit/friends/top`, `Usion.user.openProfile`. `Usion.ready`, `Usion.user.info`, `Usion.game.emit` хориотой.
- Leaderboard тохиргоо (эхний бүртгэлд, дараа нь өөрчлөгдөхгүй): `{"enabled": true, "order": "desc", "mode": "best", "metric": "score"}`.
- Нээхэд шууд тоглолт — цэс, заавар, mode picker байхгүй. Тоглоом доторх header/лого, дуу унтраах товч, чат байхгүй.
- Viewport: `width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover`; `user-select:none`, `-webkit-touch-callout:none`, `-webkit-tap-highlight-color:transparent`, `touch-action:manipulation`, `overscroll-behavior:none`; canvas дээр `touch-action:none` + `{passive:false}` `preventDefault()`; `draggable="false"`.
- Хэл: `mn` үндсэн, `en` нөөц. Хэрэглэгчид харагдах бүх текст `i18n.js`-ээр.
- `credentials.env`, `USION_API_TOKEN` хэзээ ч repo, лог, тоглоомын код руу орохгүй. Token файл: `C:/Users/Admin/AppData/Local/Temp/claude/96fcd37ef4f913cb/8d406cd0-6bd0-420e-a602-4cc584fc57b4/scratchpad/usions-skill/usion-app/credentials.env` (уншихдаа хэвлэхгүй).
- Repo үүсгэх, push, Usions-д upload/register — алхам бүрийн өмнө хэрэглэгчээс зөвшөөрөл.
- Usions production шалгах жагсаалт: **390×844** болон desktop, light/dark сэдэв, mn/en, loading/empty/offline/error төлөв, keyboard (үр дүнгийн дэлгэцийн товчнууд Tab/Enter-ээр), accessible нэрс. Гараар шалгах алхам бүр 390×844 дээр.
- GitHub Pages кэш (~10 мин) — build алхамгүй тул хувилбарын query нэмэхгүй; шинэчлэл ~10 минутын дотор хүрнэ (Claude-ын шийдвэр).
- Commit identity: repo-local `Sarul72` + GitHub noreply (тохируулсан). Commit мессеж бүр `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`-оор төгсөнө.

## Review Focus

1. **INIT хоцорч ирэх** (standalone fallback-ийн дараа) → тоглоом Usions горимд шилжиж, хүлээгдэж буй оноогоо илгээнэ. *Тест: Task 8 `late INIT upgrades and flushes pending`.*
2. **Тоглолт дундуур апп хаагдах** (WebView алагдах, `beforeunload` ирэхгүй) → тавилт бүрийн дараа хадгалагдсан, дахин нээхэд үргэлжилнэ. *Тест: Task 5 `serialize round-trip mid-game`, Task 8 `saveProgress after every move`.*
3. **Чирж байгаад самбараас гадна суллах / хоёр дахь хуруу** → дүрс тавиур руу буцна, давхар тавилт үгүй. *Тест: Task 6 `resolveDrop off-board returns null`, `second pointer ignored`.*
4. **Хэвтээ/жижиг дэлгэц, эргүүлэх** → самбар дөрвөлжин, бүтэн харагдана, тавиур давхцахгүй. *Тест: Task 6 `computeLayout` 375×812, 812×375, 320×480.*
5. **Эвдэрсэн/хуучин хадгалсан төлөв** → үл тоож шинэ тоглолт эхэлнэ, хоосон дэлгэц биш. *Тест: Task 5 `deserialize rejects garbage and wrong version`, Task 8 `corrupt localStorage returns null`.*

---

## Файлын бүтэц

```
package.json                 {"type":"module","scripts":{"test":"node --test tests/"}}
.github/workflows/pages.yml  game/ хавтсыг GitHub Pages руу (Task 10)
game/
  index.html                 markup, viewport, нөхцөлт SDK loader, <script type="module" src="js/main.js">
  style.css                  reset, HUD, results overlay, хээ хүрээ
  js/rng.js                  seed-тэй RNG (mulberry32)
  js/pieces.js               дүрсний багц
  js/board.js                8×8 талбар: тавих, шугам олох/арилгах, мөс
  js/scoring.js              оноо, комбо, сүрэг бонус
  js/seasons.js              улирал/жилийн босго
  js/generator.js            тавиурын 3 дүрс (мал, мөс, хүндрэл)
  js/game.js                 тоглолтын төлөв, applyMove, serialize
  js/layout.js               дэлгэцийн байршил (цэвэр функц)
  js/input.js                resolveDrop (цэвэр) + pointer чирэлт
  js/render.js               Canvas зурах, эффект
  js/audio.js                Web Audio дуу
  js/i18n.js                 mn/en текст
  js/platform.js             Usions/standalone холболт, хадгалалт, оноо илгээх дараалал
  js/results.js              тоглолт дууссан дэлгэц (DOM)
  js/main.js                 бүгдийг холбох
tests/*.test.js
```

---

### Task 1: Төслийн суурь + RNG + дүрсүүд

**Files:**
- Create: `package.json`, `game/js/rng.js`, `game/js/pieces.js`
- Test: `tests/rng.test.js`, `tests/pieces.test.js`

**Interfaces:**
- Produces:
  - `createRng(seed: number) -> { next(): number /* [0,1) */, int(n: number): number /* 0..n-1 */, pick(arr), getState(): number }`
  - `restoreRng(state: number) -> same shape` (`getState()`-ээс авсан uint32-оос яг үргэлжилнэ)
  - `SHAPES: Array<{ id: string, cells: Array<[row:number, col:number]>, size: 's'|'m'|'l' }>` — бүгд normalized (хамгийн бага row/col = 0), эргүүлэлт тус бүр тусдаа entry.
  - `shapeById(id: string) -> shape`

- [ ] **Step 1: `package.json` үүсгэх** — `{"name":"surag","private":true,"type":"module","scripts":{"test":"node --test tests/"}}`

- [ ] **Step 2: Failing tests бичих**

```js
// tests/rng.test.js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { createRng, restoreRng } from '../game/js/rng.js';
test('same seed same sequence', () => {
  const a = createRng(42), b = createRng(42);
  for (let i = 0; i < 100; i++) assert.equal(a.next(), b.next());
});
test('next in [0,1) and int in range', () => {
  const r = createRng(1);
  for (let i = 0; i < 1000; i++) { const x = r.next(); assert.ok(x >= 0 && x < 1); const k = r.int(5); assert.ok(Number.isInteger(k) && k >= 0 && k < 5); }
});
test('restoreRng continues exactly', () => {
  const a = createRng(7); a.next(); a.next();
  const b = restoreRng(a.getState());
  for (let i = 0; i < 20; i++) assert.equal(a.next(), b.next());
});
```

```js
// tests/pieces.test.js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { SHAPES, shapeById } from '../game/js/pieces.js';
test('ids unique and shapes normalized', () => {
  assert.equal(new Set(SHAPES.map(s => s.id)).size, SHAPES.length);
  for (const s of SHAPES) {
    assert.equal(Math.min(...s.cells.map(c => c[0])), 0);
    assert.equal(Math.min(...s.cells.map(c => c[1])), 0);
    assert.ok(s.cells.length >= 1 && s.cells.length <= 9);
    assert.ok(['s','m','l'].includes(s.size));
  }
});
test('no two shapes have identical cell sets', () => {
  const keys = SHAPES.map(s => s.cells.map(c => c.join(',')).sort().join(';'));
  assert.equal(new Set(keys).size, keys.length);
});
test('contains the base set', () => {
  for (const id of ['dot','i2h','i2v','i3h','i3v','o2','i4h','i4v','i5h','i5v','sq3','r23','r32']) assert.ok(shapeById(id), id);
  assert.equal(shapeById('sq3').cells.length, 9);
});
```

- [ ] **Step 3: Run** `npm test` → FAIL (модуль байхгүй).

- [ ] **Step 4: `rng.js` хэрэгжүүлэх** — mulberry32, state нь uint32 (`>>> 0`).

- [ ] **Step 5: `pieces.js` хэрэгжүүлэх.** Суурь дүрсүүд ба `size`:
  - `s`: `dot` (1), `i2` (2-шулуун), `i3` (3-шулуун), `l3` (3-өнцөг)
  - `m`: `o2` (2×2), `i4`, `t4`, `l4`, `j4`, `s4`, `z4`
  - `l`: `i5`, `c3` (3×3 том өнцөг, 5 нүд), `r23` (2 мөр × 3 багана), `r32`, `sq3` (3×3)
  
  `rotate90` + normalize-оор бүх өвөрмөц эргүүлэлтийг үүсгэнэ. Id: шулуунууд `h`/`v` дагавартай (`i2h`, `i2v`…), бусад нь `_0.._3` (`l3_0`, `t4_2`…), давхардсан эргүүлэлтийг хасна (`o2`, `sq3` нэг л entry).

- [ ] **Step 6: Run** `npm test` → PASS.

- [ ] **Step 7: Commit** — `git add package.json game/js/rng.js game/js/pieces.js tests/ && git commit -m "feat: seeded rng and piece set"`

---

### Task 2: Талбар (тавих, шугам, мөс)

**Files:**
- Create: `game/js/board.js`
- Test: `tests/board.test.js`

**Interfaces:**
- Consumes: `SHAPES` (Task 1)
- Produces:
  - `SIZE = 8`
  - `Cell = null | { color: number, animal: string|null, ice: boolean }`
  - `Piece = { shapeId: string, cells: Array<[r,c]>, color: number, tokens: Array<{ animal: string|null, ice: boolean }> }` (`tokens[i]` ↔ `cells[i]`)
  - `createBoard() -> Cell[]` (урт 64, index = `r*8+c`)
  - `canPlace(board, cells, row, col) -> boolean`
  - `place(board, piece, row, col) -> Cell[]` (шинэ массив, оролтыг өөрчлөхгүй)
  - `findFullLines(board) -> { rows: number[], cols: number[] }`
  - `clearLines(board, lines) -> { board: Cell[], removed: Cell[], cracked: number }` — мөр/баганын нэгдлийн нүд бүр нэг удаа: `ice:true` бол `ice:false` болж **үлдэнэ** (`cracked++`, мал нь үлдэнэ), бусад нь `null` болж `removed`-д орно.
  - `fitsAnywhere(board, cells) -> boolean`
  - `isEmpty(board) -> boolean`

- [ ] **Step 1: Failing tests**

```js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as B from '../game/js/board.js';
const blk = (o = {}) => ({ color: 0, animal: null, ice: false, ...o });
const dot = (tok = {}) => ({ shapeId: 'dot', cells: [[0,0]], color: 1, tokens: [{ animal: null, ice: false, ...tok }] });
const fillRow = (b, r, except = -1, mk = blk) => { for (let c = 0; c < 8; c++) if (c !== except) b[r*8+c] = mk(); return b; };

test('canPlace respects bounds and occupancy', () => {
  const b = B.createBoard();
  assert.equal(B.canPlace(b, [[0,0],[0,1]], 0, 6), true);
  assert.equal(B.canPlace(b, [[0,0],[0,1]], 0, 7), false);
  b[0] = blk(); assert.equal(B.canPlace(b, [[0,0]], 0, 0), false);
});
test('place is immutable and copies tokens', () => {
  const b = B.createBoard(); const nb = B.place(b, dot({ animal: 'sheep' }), 2, 3);
  assert.equal(b[19], null); assert.deepEqual(nb[19], { color: 1, animal: 'sheep', ice: false });
});
test('row and column found and cleared once at intersection', () => {
  const b = B.createBoard(); fillRow(b, 0); for (let r = 0; r < 8; r++) b[r*8] = blk();
  const lines = B.findFullLines(b);
  assert.deepEqual(lines, { rows: [0], cols: [0] });
  const res = B.clearLines(b, lines);
  assert.equal(res.removed.length, 15); assert.ok(B.isEmpty(res.board));
});
test('ice cracks and stays, keeping its animal', () => {
  const b = fillRow(B.createBoard(), 4); b[4*8+2] = blk({ ice: true, animal: 'goat' });
  const res = B.clearLines(b, B.findFullLines(b));
  assert.equal(res.cracked, 1); assert.equal(res.removed.length, 7);
  assert.deepEqual(res.board[4*8+2], { color: 0, animal: 'goat', ice: false });
});
test('fitsAnywhere', () => {
  const b = B.createBoard(); for (let i = 0; i < 64; i++) b[i] = blk(); b[63] = null;
  assert.equal(B.fitsAnywhere(b, [[0,0]]), true);
  assert.equal(B.fitsAnywhere(b, [[0,0],[0,1]]), false);
});
```

- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: `board.js` хэрэгжүүлэх.**
- [ ] **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** — `feat: board placement, line clearing and ice`

---

### Task 3: Оноо + улирал

**Files:**
- Create: `game/js/scoring.js`, `game/js/seasons.js`
- Test: `tests/scoring.test.js`, `tests/seasons.test.js`

**Interfaces:**
- Produces:
  - `placementPoints(cellCount) -> cellCount`
  - `linePoints(n) -> 10 * n * n`
  - `comboMultiplier(combo) -> 1 + 0.5 * (combo - 1)` (`combo >= 1`; анхны арилгалт ×1)
  - `herdBonus(removed: Cell[]) -> { points: number, herds: Array<{ animal: string, count: number }> }` — мал тус бүрийн тоо `>=3` бол `50*count`, `>=5` бол `100*count`.
  - `PERFECT_CLEAR_BONUS = 300`, `DRY_STREAK_RESET = 3`
  - `SEASON_OFFSETS = [0, 400, 1000, 1800]`, `YEAR_SPAN = 2800`, `YEAR_GROWTH = 1.6`
  - `seasonAt(score) -> { year: number, season: 0|1|2|3 }` (0 Хавар, 1 Зун, 2 Намар, 3 Өвөл). Жил `k` нь `YEAR_SPAN * YEAR_GROWTH^k` урттай; түүн доторх улирлын босго `SEASON_OFFSETS[i] * YEAR_GROWTH^k`.

  *Тайлбар:* Спекийн босго (1000/2500/4500) 3–5 минутын тоглолтод хэт өндөр (минутад ~400 оноо) тул Claude багасгав — спек 13-р хэсэг тааруулахыг builder-т үлдээсэн.

- [ ] **Step 1: Failing tests**

```js
// tests/scoring.test.js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as S from '../game/js/scoring.js';
const c = a => ({ color: 0, animal: a, ice: false });
test('line points and combo', () => {
  assert.equal(S.linePoints(1), 10); assert.equal(S.linePoints(2), 40); assert.equal(S.linePoints(3), 90);
  assert.equal(S.comboMultiplier(1), 1); assert.equal(S.comboMultiplier(2), 1.5); assert.equal(S.comboMultiplier(4), 2.5);
});
test('herd bonus thresholds', () => {
  assert.deepEqual(S.herdBonus([c('sheep'), c('sheep'), c(null)]), { points: 0, herds: [] });
  assert.equal(S.herdBonus([c('sheep'), c('sheep'), c('sheep')]).points, 150);
  assert.equal(S.herdBonus(Array(5).fill(0).map(() => c('horse'))).points, 500);
  const mixed = S.herdBonus([...Array(3).fill(0).map(() => c('goat')), ...Array(4).fill(0).map(() => c('camel'))]);
  assert.equal(mixed.points, 150 + 200); assert.equal(mixed.herds.length, 2);
});
```

```js
// tests/seasons.test.js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { seasonAt } from '../game/js/seasons.js';
test('season boundaries year 0 and 1', () => {
  assert.deepEqual(seasonAt(0), { year: 0, season: 0 });
  assert.deepEqual(seasonAt(399), { year: 0, season: 0 });
  assert.deepEqual(seasonAt(400), { year: 0, season: 1 });
  assert.deepEqual(seasonAt(1000), { year: 0, season: 2 });
  assert.deepEqual(seasonAt(1800), { year: 0, season: 3 });
  assert.deepEqual(seasonAt(2799), { year: 0, season: 3 });
  assert.deepEqual(seasonAt(2800), { year: 1, season: 0 });
  assert.deepEqual(seasonAt(3439), { year: 1, season: 0 });
  assert.deepEqual(seasonAt(3440), { year: 1, season: 1 });
});
test('huge scores do not hang', () => { assert.ok(seasonAt(1e9).year > 5); });
```

- [ ] **Step 2: Run** → FAIL. **Step 3:** хэрэгжүүлэх (float алдаанаас сэргийлж босгыг `Math.round`). **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat: scoring, herd bonus and seasons`

---

### Task 4: Тавиурын дүрс үүсгэгч

**Files:**
- Create: `game/js/generator.js`
- Test: `tests/generator.test.js`

**Interfaces:**
- Consumes: `createRng` (T1), `SHAPES` (T1), `fitsAnywhere`, `Piece` (T2)
- Produces:
  - `ANIMALS = ['sheep', 'goat', 'horse', 'cow', 'camel']`
  - `PALETTE_SIZE = 6`
  - `makeTray(rng, { year, season }, board: Cell[] | null) -> Piece[3]`

  Дүрэм (тоонууд — тохируулах тогтмол, файлын дээд талд):
  - Хэмжээний жин: жил 0 `{ s: 5, m: 4, l: 2 }`; жил бүр `l += 1`, `s = max(2, s - 1)`. Хэмжээ сонгосны дараа тэр бүлгээс жигд санамсаргүй дүрс.
  - Мал: жил 0-д эхний 3 төрөл (`sheep, goat, horse`), жил ≥1-д бүх 5. Дүрс бүрт жил 0: 0.5 магадлалаар 1 мал; жил ≥1: 2 удаа тус бүр 0.6 магадлалаар (өөр өөр нүдэнд, нийт ≤2).
  - Мөс: зөвхөн `season === 3` үед нүд бүр 0.3 магадлалаар `ice: true`.
  - `color = rng.int(PALETTE_SIZE)`.
  - `board` өгөгдсөн бол хамгийн ихдээ 20 удаа дахин үүсгэж, ядаж нэг дүрс `fitsAnywhere` байх тавиурыг буцаана; олдохгүй бол сүүлийнхийг. `board === null` (2-р шатны уралдаан) бол шалгахгүй.

- [ ] **Step 1: Failing tests**

```js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { createRng } from '../game/js/rng.js';
import { makeTray, ANIMALS } from '../game/js/generator.js';
import { createBoard, fitsAnywhere } from '../game/js/board.js';
const all = (seed, ctx, board = null, n = 50) => Array.from({ length: n }, (_, i) => makeTray(createRng(seed + i), ctx, board)).flat();
test('deterministic per seed', () => {
  assert.deepEqual(makeTray(createRng(9), { year: 0, season: 0 }, null), makeTray(createRng(9), { year: 0, season: 0 }, null));
});
test('tray has 3 pieces with aligned tokens', () => {
  for (const p of makeTray(createRng(3), { year: 0, season: 0 }, null)) assert.equal(p.tokens.length, p.cells.length);
});
test('no ice outside winter, some ice in winter', () => {
  assert.ok(all(1, { year: 0, season: 2 }).every(p => p.tokens.every(t => !t.ice)));
  assert.ok(all(1, { year: 0, season: 3 }).some(p => p.tokens.some(t => t.ice)));
});
test('year 0 uses only first three animals; max 2 per piece', () => {
  const y0 = all(5, { year: 0, season: 0 }).flatMap(p => p.tokens.map(t => t.animal)).filter(Boolean);
  assert.ok(y0.every(a => ANIMALS.slice(0, 3).includes(a)));
  assert.ok(all(5, { year: 2, season: 0 }).every(p => p.tokens.filter(t => t.animal).length <= 2));
});
test('fit guarantee on a nearly full board', () => {
  const b = createBoard(); for (let i = 0; i < 64; i++) b[i] = { color: 0, animal: null, ice: false };
  b[0] = b[1] = b[8] = b[9] = null; // 2x2 hole
  for (let s = 0; s < 30; s++) assert.ok(makeTray(createRng(s), { year: 0, season: 0 }, b).some(p => fitsAnywhere(b, p.cells)));
});
```

- [ ] **Step 2: Run** → FAIL. **Step 3:** хэрэгжүүлэх. **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat: tray generator with animals, ice and fit guarantee`

---

### Task 5: Тоглолтын төлөв (`applyMove`, хадгалалт)

**Files:**
- Create: `game/js/game.js`
- Test: `tests/game.test.js`

**Interfaces:**
- Consumes: T1–T4 бүгд.
- Produces:
  - `GameState = { v: 1, board, tray: Array<Piece|null>, score, combo, dry, year, season, over: boolean, rng: number /* rng state */, moves: number }`
  - `newGame(seed: number) -> GameState`
  - `applyMove(state, trayIndex, row, col) -> { state: GameState, events: GameEvent[] } | null` (тавих боломжгүй, хоосон slot, эсвэл `over` бол `null`; оролтыг өөрчлөхгүй)
  - `GameEvent`:
    - `{ type: 'place', cells: [r,c][], points }`
    - `{ type: 'clear', rows, cols, points, combo, removed: Cell[], cracked }`
    - `{ type: 'herd', herds: [{animal,count}], points }`
    - `{ type: 'perfect', points: 300 }`
    - `{ type: 'season', year, season }`
    - `{ type: 'tray' }` (шинэ 3 дүрс)
    - `{ type: 'gameover', score }`
  - `serialize(state) -> object` (JSON-safe), `deserialize(obj) -> GameState | null` (`v !== 1`, хэлбэр буруу, массивын урт буруу бол `null`)

  `applyMove` дараалал: тавих → `placementPoints` → шугам байвал `clearLines`, `combo += 1`, `round(linePoints(n) * comboMultiplier(combo))`, `herdBonus(removed)`, талбар хоосон бол +300, `dry = 0`; шугамгүй бол `dry += 1`, `dry >= 3` → `combo = 0` → slot-ыг `null` → бүгд `null` бол `makeTray(rng, seasonAt(score), board)` → улирал өөрчлөгдсөн бол `season` event → үлдсэн дүрсийн аль нь ч багтахгүй бол `over = true` + `gameover`. Шугам нь `n = rows.length + cols.length`.

- [ ] **Step 1: Failing tests** (тусгай төлөв бэлдэхдээ `newGame(1)`-ийн `board`, `tray`-г гараар солино)

```js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { newGame, applyMove, serialize, deserialize } from '../game/js/game.js';
const blk = (o = {}) => ({ color: 0, animal: null, ice: false, ...o });
const dot = (tok = {}) => ({ shapeId: 'dot', cells: [[0,0]], color: 1, tokens: [{ animal: null, ice: false, ...tok }] });
const withTray = (s, tray) => ({ ...s, tray });

test('new game: empty board, 3 pieces, score 0, spring', () => {
  const s = newGame(1);
  assert.equal(s.score, 0); assert.equal(s.tray.filter(Boolean).length, 3);
  assert.equal(s.year, 0); assert.equal(s.season, 0); assert.equal(s.over, false);
});
test('invalid move returns null and does not mutate', () => {
  const s = withTray(newGame(1), [dot(), dot(), dot()]); s.board[0] = blk();
  assert.equal(applyMove(s, 0, 0, 0), null); assert.equal(applyMove(s, 0, 8, 0), null);
  assert.equal(s.tray[0].shapeId, 'dot');
});
test('completing a row scores 1 + 10', () => {
  const s = withTray(newGame(1), [dot(), dot(), dot()]);
  for (let c = 0; c < 7; c++) s.board[c] = blk();
  s.board[63] = blk(); // keep board non-empty after clear
  const r = applyMove(s, 0, 0, 7);
  assert.equal(r.state.score, 11);
  assert.ok(r.events.some(e => e.type === 'clear' && e.points === 10));
});
test('second consecutive clear gets x1.5', () => {
  let s = withTray(newGame(1), [dot(), dot(), dot()]); s.board[63] = blk();
  for (let c = 0; c < 7; c++) { s.board[c] = blk(); s.board[8 + c] = blk(); }
  s = applyMove(s, 0, 0, 7).state;
  const r = applyMove(s, 1, 1, 7);
  assert.equal(r.state.score - s.score, 1 + 15);
});
test('herd of three sheep adds 150', () => {
  const s = withTray(newGame(1), [dot({ animal: 'sheep' }), dot(), dot()]); s.board[63] = blk();
  for (let c = 0; c < 7; c++) s.board[c] = blk({ animal: c < 2 ? 'sheep' : null });
  const r = applyMove(s, 0, 0, 7);
  assert.equal(r.state.score, 1 + 10 + 150);
  assert.ok(r.events.some(e => e.type === 'herd'));
});
test('perfect clear adds 300', () => {
  const s = withTray(newGame(1), [dot(), dot(), dot()]);
  for (let c = 0; c < 7; c++) s.board[c] = blk();
  assert.equal(applyMove(s, 0, 0, 7).state.score, 1 + 10 + 300);
});
test('three dry moves reset combo', () => {
  let s = withTray(newGame(1), [dot(), dot(), dot()]); s.combo = 2;
  s = applyMove(s, 0, 4, 0).state; s = applyMove(s, 1, 4, 2).state;
  assert.equal(s.combo, 2);
  s = { ...s, tray: [dot(), null, null] }; s = applyMove(s, 0, 4, 4).state;
  assert.equal(s.combo, 0);
});
test('using all 3 pieces deals a new tray', () => {
  let s = withTray(newGame(1), [dot(), dot(), dot()]);
  s = applyMove(s, 0, 5, 0).state; s = applyMove(s, 1, 5, 2).state;
  const r = applyMove(s, 2, 5, 4);
  assert.equal(r.state.tray.filter(Boolean).length, 3);
  assert.ok(r.events.some(e => e.type === 'tray'));
});
test('game over when nothing fits', () => {
  const big = { shapeId: 'sq3', cells: [[0,0],[0,1],[0,2],[1,0],[1,1],[1,2],[2,0],[2,1],[2,2]], color: 0, tokens: Array(9).fill({ animal: null, ice: false }) };
  const s = withTray(newGame(1), [dot(), big, null]);
  for (let i = 0; i < 64; i++) s.board[i] = (i % 2 === 0) ? null : blk(); // checkerboard
  const r = applyMove(s, 0, 0, 0);
  assert.equal(r.state.over, true); assert.ok(r.events.some(e => e.type === 'gameover'));
  assert.equal(applyMove(r.state, 1, 0, 0), null);
});
test('serialize round-trip mid-game', () => {
  let s = newGame(5); const m = (() => { for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const x = applyMove(s, 0, r, c); if (x) return x; } })();
  s = m.state;
  const back = deserialize(JSON.parse(JSON.stringify(serialize(s))));
  assert.deepEqual(back, s);
});
test('deserialize rejects garbage and wrong version', () => {
  for (const bad of [null, 42, 'x', {}, { v: 2 }, { ...serialize(newGame(1)), board: [1, 2] }]) assert.equal(deserialize(bad), null);
});
```

- [ ] **Step 2: Run** → FAIL. **Step 3:** хэрэгжүүлэх. **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat: game state machine with events and save format`

---

### Task 6: Тоглогдох хувилбар (layout, input, render, main)

**Files:**
- Create: `game/index.html`, `game/style.css`, `game/js/layout.js`, `game/js/input.js`, `game/js/render.js`, `game/js/main.js`
- Test: `tests/layout.test.js`, `tests/input.test.js`

**Interfaces:**
- Consumes: `newGame`, `applyMove`, `GameState`, `GameEvent` (T5); `canPlace`, `findFullLines`, `place` (T2) — ghost болон арилах шугамын урьдчилсан харагдацад.
- Produces:
  - `computeLayout(width, height) -> { cell, boardX, boardY, boardSize, hudY, hudH, trayY, trayH, trayCell, slotXs: [number,number,number] }` — 16px хажуугийн зай; `hudH = 56`; `trayH = boardSize * 0.42` орчим; самбар `min(width - 32, height - hudH - trayH - 32)`-аас тооцно; `cell = floor(boardSize / 8)`.
  - `resolveDrop(layout, cells, px, py, liftPx) -> { row, col } | null` — дүрсний зүүн-дээд нүдний байрлал. Хурууны цэгийг `liftPx`-ээр дээш шилжүүлж, дүрсний төвийг тэнд тавина, хамгийн ойрын нүд рүү бөөрөнхийлнө; дүрс самбараас бүрэн гарвал `null` (тавих боломжийг `canPlace` шалгана).
  - `LIFT_CELLS = 1.5` (`liftPx = LIFT_CELLS * layout.cell`)
  - `attachInput(canvas, { getLayout, getState, onDrag(drag|null), onDrop(trayIndex,row,col) })` — нэг л `pointerId`-г дагана; хоёр дахь хуруу үл тоогдоно; `pointercancel` → тавиур руу буцна.
  - `createRenderer(canvas) -> { resize(layout, dpr), draw(view), addEffects(events, layout) }`; `view = { state, drag: {trayIndex,x,y}|null, ghost: {row,col,valid}|null, preview: {rows,cols} }`

- [ ] **Step 1: Failing tests**

```js
// tests/layout.test.js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { computeLayout } from '../game/js/layout.js';
for (const [w, h] of [[390, 844], [375, 812], [812, 375], [320, 480], [1280, 800]]) {
  test(`layout fits ${w}x${h}`, () => {
    const L = computeLayout(w, h);
    assert.equal(L.boardSize, L.cell * 8);
    assert.ok(L.boardX >= 16 && L.boardX + L.boardSize <= w - 16);
    assert.ok(L.boardY >= L.hudY + L.hudH);
    assert.ok(L.boardY + L.boardSize <= L.trayY, 'board above tray');
    assert.ok(L.trayY + L.trayH <= h, 'tray on screen');
    assert.ok(L.cell >= 20);
  });
}
```

```js
// tests/input.test.js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { computeLayout } from '../game/js/layout.js';
import { resolveDrop } from '../game/js/input.js';
const L = computeLayout(375, 812);
const center = (r, c) => [L.boardX + (c + 0.5) * L.cell, L.boardY + (r + 0.5) * L.cell];
test('dot dropped over cell (3,4) with lift', () => {
  const [x, y] = center(3, 4); assert.deepEqual(resolveDrop(L, [[0,0]], x, y + 1.5 * L.cell, 1.5 * L.cell), { row: 3, col: 4 });
});
test('2x2 centred over cells (2..3, 5..6)', () => {
  const x = L.boardX + 6 * L.cell, y = L.boardY + 3 * L.cell;
  assert.deepEqual(resolveDrop(L, [[0,0],[0,1],[1,0],[1,1]], x, y, 0), { row: 2, col: 5 });
});
test('off-board returns null', () => {
  assert.equal(resolveDrop(L, [[0,0]], 2, 2, 0), null);
  assert.equal(resolveDrop(L, [[0,0]], L.boardX + 4 * L.cell, L.trayY + L.trayH, 0), null);
});
```

- [ ] **Step 2: Run** → FAIL. **Step 3:** `layout.js`, `resolveDrop` хэрэгжүүлэх. **Step 4: Run** → PASS.

- [ ] **Step 5: `index.html` + `style.css`** — Global Constraints-ийн viewport/CSS reset; `<canvas id="game" draggable="false">`; `<div id="hud">` (оноо, шилдэг, улирлын шошго); `<div id="results" hidden>`; нөхцөлт SDK loader:

```html
<script>
  if (!window.Usion) { var s = document.createElement('script'); s.src = 'https://usions.com/usion-sdk.js'; document.head.appendChild(s); }
</script>
<script type="module" src="js/main.js"></script>
```

- [ ] **Step 6: `render.js` + `input.js` (`attachInput`) + `main.js`** — энгийн өнгөөр: самбар, тавиурын 3 дүрс (`trayCell` хэмжээгээр), чирэгдэж буй дүрс хуруунаас `liftPx` дээр, ghost (валид бол бүдэг, үгүй бол харуулахгүй), арилах мөр/баганыг тодруулах. `main.js`: `newGame(Date.now() >>> 0)`, `requestAnimationFrame` давталт, `resize`/`orientationchange` дээр `computeLayout` + `devicePixelRatio`.

- [ ] **Step 7: Гараар шалгах** — `npx serve game` (эсвэл `python -m http.server -d game 8080`) → browser pane, `resize_window` 375×812: дүрс чирж тавих, мөр арилах, 3 дүрс дуусахад шинэ гарах, буруу газар суллахад буцах, самбараас гадна суллахад буцах, тоглолт дуусах (консолд). Хэвтээ 812×375 дээр бүгд харагдах.

- [ ] **Step 8: Commit** — `feat: playable board with drag and drop`

---

### Task 7: Монгол дүр төрх, эффект, дуу

**Files:**
- Modify: `game/js/render.js`, `game/style.css`, `game/js/main.js`
- Create: `game/js/audio.js`, `game/js/art.js`

**Interfaces:**
- Consumes: `GameEvent` (T5), `createRenderer` (T6)
- Produces:
  - `SEASON_THEMES: Array<{ bg: string, board: string, palette: string[6], accent: string }>` (index = season) — `art.js`
  - `drawAnimal(ctx, animal, x, y, size)` — 5 малын энгийн тод дүрс (path/SVG→Image; emoji **биш**) — `art.js`
  - `drawOrnament(ctx, x, y, w, h, color)` — самбарын өлзий/хаан бугуйвч хээтэй хүрээ — `art.js`
  - `createAudio() -> { unlock(), play(name: 'place'|'clear'|'herd'|'season'|'perfect'|'over') }` — Web Audio-оор синтезлэсэн богино дуу; анхны `pointerdown` дээр `unlock()`; дуу унтраах товч байхгүй.
  - Renderer `addEffects`: `clear` → нүд тус бүр бутрах тоосонцор; `herd` → "Сүрэг! +N" том бичиг + малын дүрс үсрэх; `perfect` → "Тал нутаг цэлмэв!"; `season` → дэлгэц дундуур улирлын туг ("Зун ирлээ"), арын өнгө 600ms-д шилжих; мөстэй нүд — цайвар хөх бүрхүүл + хагарал зураас.
  - Анхны тоглолтод (`storage` флаг `surag.tutorial` байхгүй үед) тавиураас самбар руу хөдөлдөг гарын дүрс; анхны амжилттай тавилтаар алга болж флаг хадгалагдана (флагийг Task 8-ийн `platform`-оор; энэ task-д `localStorage`-оор түр).
  - `prefers-reduced-motion` үед тоосонцор/сэгсрэлт унтарна.
  - Light/dark: самбар, блок, малын өнгө хоёр сэдэвт ижил (тоглоомын өөрийн өнгө); арын фон, HUD, үр дүнгийн overlay нь `theme`-ээр солигдоно (`document.documentElement.dataset.theme = 'light'|'dark'`, CSS token-ууд). Task 8-аас өмнө `prefers-color-scheme`-ээр.

- [ ] **Step 1:** `art.js` — улирлын 4 сэдэв, 5 мал, хээ хүрээ.
- [ ] **Step 2:** `render.js` эффектүүд + мөс + улирлын шилжилт.
- [ ] **Step 3:** `audio.js` + `main.js`-д events → `audio.play`, `renderer.addEffects`.
- [ ] **Step 4:** Tutorial гар.
- [ ] **Step 5: Гараар шалгах** (browser pane 375×812): 4 улирал (debug-д `?score=1800` query-ээр эхлэх оноог тохируулдаг жижиг dev hook — зөвхөн `location.hostname === 'localhost'` үед), сүрэг бонус, мөс хагарах, perfect clear харагдана; консолд алдаагүй. `npm test` → PASS хэвээр.
- [ ] **Step 6: Commit** — `feat: mongolian theme, seasons visuals, effects and sound`

---

### Task 8: Хэл + Usions холболт + хадгалалт

**Files:**
- Create: `game/js/i18n.js`, `game/js/platform.js`
- Modify: `game/js/main.js`, `game/js/render.js` (текстүүдийг `t()`-ээр)
- Test: `tests/i18n.test.js`, `tests/platform.test.js`

**Interfaces:**
- Consumes: `serialize`, `deserialize` (T5)
- Produces:
  - `setLang(code: string)` (`'en…'` → en, бусад → mn), `t(key, vars?)` — `{n}`, `{season}` орлуулга.
  - `createPlatform({ usion = globalThis.Usion, local = globalThis.localStorage, timeoutMs = 4000 }) -> Platform`
  - `Platform = {`
    - `ready: Promise<{ inUsions: boolean, lang: string, theme: 'light'|'dark' }>` — `Usion.init(cb)`; `timeoutMs` дотор ирэхгүй бол standalone гэж шийдэх ч хожуу INIT-ийг хүлээн авна. `usion` undefined бол шууд standalone.
    - `onUpgrade(cb)` — хожуу INIT ирэхэд дуудагдана; аль хэдийн upgrade болсон бол `cb`-г шууд дуудна. Upgrade болмогц `flushPending()`-ийг өөрөө дуудна.
    - `inUsions(): boolean`
    - `load(key): Promise<any|null>` / `save(key, value): Promise<void>` / `remove(key): Promise<void>` — Usions-д `Usion.storage`, үгүй бол `localStorage` (JSON; эвдэрсэн бол `null`).
    - `submitScore(score): Promise<{ best: number, rank: number|null } | null>` — эхлээд `surag.pending`-д бичнэ (байгаа pending-ээс их бол), `Usion.leaderboard.submit(score)` → `result.success === true` үед л pending устгана; standalone бол pending үлдээж local best буцаана.
    - `flushPending(): Promise<void>` — INIT болон upgrade үед. Pending-ийг `Usion.storage` **ба** `localStorage` хоёроос уншиж ихийг нь илгээнэ, амжилттай бол хоёуланг нь устгана. Зэрэг дуудалтууд нэг in-flight promise-ийг хуваалцана (давхар submit үгүй).
    - `boards(): Promise<{ friends: Entry[], top: Entry[] }>` — тус тусдаа try/catch; алдаатай нь `null`.
    - `openProfile(userId)` — `Usion.user.openProfile`.
  - `}`
  - Storage key-ууд: `surag.save.v1` (тоглолтын төлөв), `surag.best` (local шилдэг), `surag.pending`, `surag.tutorial`.

  **Exact copy (i18n):**

  | key | mn | en |
  |---|---|---|
  | score | Оноо | Score |
  | best | Шилдэг | Best |
  | season0..3 | Хавар / Зун / Намар / Өвөл | Spring / Summer / Autumn / Winter |
  | year | {n}-р жил | Year {n} |
  | seasonArrive | {season} ирлээ | {season} has come |
  | herd | Сүрэг! | Herd! |
  | perfect | Тал нутаг цэлмэв! | Clear steppe! |
  | gameOver | Зай дууслаа | No more room |
  | newRecord | Шинэ рекорд! | New record! |
  | playAgain | Дахин тоглох | Play again |
  | friends | Найзууд | Friends |
  | global | Бүгд | Everyone |
  | loading | Ачаалж байна… | Loading… |
  | emptyFriends | Найзууд чинь хараахан тоглоогүй байна | None of your friends have played yet |
  | loadError | Ачаалж чадсангүй | Couldn't load |
  | retry | Дахин оролдох | Retry |

- [ ] **Step 1: Failing tests**

```js
// tests/platform.test.js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { createPlatform } from '../game/js/platform.js';
const memLocal = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
function fakeUsion({ initDelay = 0, submitOk = true } = {}) {
  const store = new Map(); const submitted = [];
  return { submitted, store,
    init(cb) { setTimeout(() => cb({ userId: 'u1', language: 'mn', theme: 'dark' }), initDelay); },
    getLanguage: () => 'mn', getTheme: () => 'dark',
    storage: { get: async k => store.has(k) ? store.get(k) : null, set: async (k, v) => { store.set(k, v); }, remove: async k => { store.delete(k); } },
    leaderboard: {
      submit: async s => { submitted.push(s); if (!submitOk) throw Object.assign(new Error('x'), { code: 'NOT_CONNECTED' }); return { success: true, score: s, best: s, rank: 1 }; },
      friends: async () => [], top: async () => [] },
    user: { openProfile() {} } };
}
test('standalone when Usion is missing', async () => {
  const p = createPlatform({ usion: undefined, local: memLocal(), timeoutMs: 10 });
  assert.equal((await p.ready).inUsions, false);
});
test('corrupt localStorage returns null', async () => {
  const local = memLocal(); local.setItem('surag.save.v1', '{not json');
  const p = createPlatform({ usion: undefined, local, timeoutMs: 10 }); await p.ready;
  assert.equal(await p.load('surag.save.v1'), null);
});
test('submit success clears pending', async () => {
  const u = fakeUsion(); const p = createPlatform({ usion: u, local: memLocal(), timeoutMs: 50 }); await p.ready;
  const r = await p.submitScore(120);
  assert.equal(r.best, 120); assert.deepEqual(u.submitted, [120]); assert.equal(await p.load('surag.pending'), null);
});
test('failed submit keeps pending for retry', async () => {
  const u = fakeUsion({ submitOk: false }); const p = createPlatform({ usion: u, local: memLocal(), timeoutMs: 50 }); await p.ready;
  assert.equal(await p.submitScore(80), null);
  assert.equal(await p.load('surag.pending'), 80);
});
test('late INIT upgrades and flushes pending', async () => {
  const u = fakeUsion({ initDelay: 60 }); const local = memLocal();
  const p = createPlatform({ usion: u, local, timeoutMs: 10 });
  assert.equal((await p.ready).inUsions, false);
  await p.submitScore(55); // standalone: kept pending locally
  const upgraded = new Promise(res => p.onUpgrade(res));
  await upgraded; await p.flushPending();
  assert.deepEqual(u.submitted, [55]); assert.equal(p.inUsions(), true);
});
```

```js
// tests/i18n.test.js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { setLang, t } from '../game/js/i18n.js';
test('mn default, en fallback, vars', () => {
  setLang('mn'); assert.equal(t('playAgain'), 'Дахин тоглох'); assert.equal(t('year', { n: 2 }), '2-р жил');
  setLang('en-US'); assert.equal(t('playAgain'), 'Play again');
  setLang('fr'); assert.equal(t('playAgain'), 'Дахин тоглох');
});
```

  *Тайлбар:* хожуу upgrade-ийн үед standalone-д хадгалагдсан pending нь `localStorage`-д байгаа; `flushPending` эхлээд local pending-ийг уншиж илгээнэ — өөр акаунтын оноо гэж үзэх эрсдэлтэй ч энэ нь зөвхөн тухайн төхөөрөмжийн, тухайн нээлтийн оноо тул зөвшөөрнө.

- [ ] **Step 2: Run** → FAIL. **Step 3:** `i18n.js`, `platform.js` хэрэгжүүлэх. **Step 4: Run** → PASS.
- [ ] **Step 5: `main.js` холбох** — `await platform.ready` (хүлээх хооронд тоглоом аль хэдийн тоглогдож болно — эхлээд local-аас ачаална) → `setLang`, theme; `load('surag.save.v1')` → `deserialize` → байвал үргэлжлүүлэх; **тавилт бүрийн дараа** `save('surag.save.v1', serialize(state))`; `gameover` дээр `remove('surag.save.v1')`, `submitScore`, local best шинэчлэх; `onUpgrade` → хэл/сэдэв шинэчлэх + `flushPending`. `Usion.game.onRoomAssigned` энэ шатанд бүртгэхгүй (2-р шат).
- [ ] **Step 6: Гараар шалгах** — дундуур reload хийхэд тоглолт үргэлжилнэ; `?lang=en` (localhost dev hook) англиар; `npm test` → PASS.
- [ ] **Step 7: Commit** — `feat: i18n, usions platform layer and progress saving`

---

### Task 9: Тоглолт дууссан дэлгэц + рекорд

**Files:**
- Create: `game/js/results.js`
- Modify: `game/style.css`, `game/js/main.js`

**Interfaces:**
- Consumes: `Platform.submitScore`, `Platform.boards`, `Platform.openProfile`, `Platform.inUsions` (T8); `t` (T8)
- Produces: `showResults(root: HTMLElement, { score, best, isRecord, platform, onReplay }) -> { close() }`

  Агуулга (дээрээс доош): `gameOver` гарчиг · том оноо · `best` (рекорд бол `newRecord` тод) · Usions-д л: `friends` / `global` таб, мөр бүр `rank · avatar · name · score`, `is_me` тодруулсан, бусдын мөр `<button>` → `openProfile(user_id)`; `loading` / `emptyFriends` / `loadError` + `retry` төлөв · доор бүтэн өргөнтэй **`playAgain`** товч (дуудлага хүлээлгүй үргэлж идэвхтэй). Оноо илгээх хариу ирсний **дараа** самбаруудыг дахин татна. Хуурамч тоглогч/оноо хэзээ ч харуулахгүй. Үр дүнгийн текст сонгогдож болно (`user-select: text`). Offline үед (`navigator.onLine === false` эсвэл алдаа) `loadError` + `retry`, оноо pending-д хадгалагдана. Бүх товч жинхэнэ `<button>`, Tab/Enter-ээр ажиллана, нээгдэхэд `playAgain` focus авна; аватарт `alt`, мөрөнд `aria-label`.

- [ ] **Step 1:** `results.js` + CSS (overlay, табууд, мөрүүд, монгол хээтэй хүрээ).
- [ ] **Step 2:** `main.js` — `gameover` event → 700ms хүлээгээд `showResults`; `onReplay` → `newGame` + `close()`.
- [ ] **Step 3: Гараар шалгах** — standalone: табгүй, оноо/шилдэг/Дахин тоглох; fake Usion-оор (`localhost`-д `?fakeUsion=1` dev hook, `tests/`-ийн fake-тэй ижил shape) табууд, хоосон найз, алдаа + retry төлөвүүд. `npm test` → PASS.
- [ ] **Step 4: Commit** — `feat: results screen with friends and global records`

---

### Task 10: GitHub repo + Pages (**хэрэглэгчийн зөвшөөрлөөр**)

**Files:**
- Create: `.github/workflows/pages.yml`, `README.md` (mn: тоглоомын тайлбар, хэрхэн ажиллуулах, `npm test`)

- [ ] **Step 1:** `pages.yml` — `on: push: branches: [main]`; `permissions: pages: write, id-token: write, contents: read`; jobs: `actions/checkout@v4` → `actions/configure-pages@v5` → `actions/upload-pages-artifact@v3` (`path: game`) → `actions/deploy-pages@v4`.
- [ ] **Step 2:** `git status`-аар `credentials.env`/token байхгүйг шалгах; `git grep -n "usion_sk_"` → хоосон.
- [ ] **Step 3: Хэрэглэгчээс зөвшөөрөл** — "`Sarul72/surag` нэртэй **нээлттэй** repo үүсгэж push хийх үү?"
- [ ] **Step 4:** `gh repo create surag --public --source . --push`; `gh api -X POST repos/Sarul72/surag/pages -f build_type=workflow`.
- [ ] **Step 5: Шалгах** — `gh run watch` → амжилттай; `https://sarul72.github.io/surag/` browser pane-д нээгдэж тоглогдоно (standalone).
- [ ] **Step 6: Commit** (workflow + README) — `ci: deploy game to github pages`

---

### Task 11: Usions-д гаргах (**хэрэглэгч Service Creator дээр**)

Service Creator вэб дээр "Static hosting" + "leaderboard mode ба metric" тохиргоо байгаа тул **GitHub Pages холбоосыг** шууд бүртгэнэ: push бүр тоглоомыг автоматаар шинэчилнэ, token ашиглахгүй. (Нөөц зам: token-оор `registry.py upload` → `register` — Usions hosting руу; зөвхөн вэб бүртгэл leaderboard тохиргоог зөвшөөрөхгүй бол.)

**Files:**
- Create: `game/icon.png` (512×512, монгол хээтэй самбар + мал), `docs/usions-registration.md` (хэрэглэгчид өгөх талбарын утгууд)

- [ ] **Step 1:** `game/icon.png` бэлдэх (canvas-аар зурж PNG болгох жижиг скрипт эсвэл гараар), commit + push.
- [ ] **Step 2:** `docs/usions-registration.md` — хэрэглэгч хуулж оруулах утгууд:
  - Нэр: `Сүрэг`
  - Тайлбар: `Дүрс тавьж мөр арилга, малаа сүрэглүүл, зудыг даван туул!`
  - Төрөл: Тоглоом · genre `puzzle` · Single-player · тоглогчийн дээд тоо 1 · үнэ 0 · Public
  - Hosting: Static hosting · Game link `https://sarul72.github.io/surag/`
  - Зураг: `https://sarul72.github.io/surag/icon.png`
  - Leaderboard: enabled · order **desc** (их нь сайн) · mode **best** · metric **score**
  - SDK: v2 (тогтвортой)
- [ ] **Step 3: Хэрэглэгч** usions.com → Service Creator → "My game is ready. Add it" → дээрх утгуудыг оруулна. Leaderboard тохиргоо анх нийтлэхэд тогтдог тул **нийтлэхээс өмнө** дахин шалгана.
- [ ] **Step 4: Хэрэглэгч Usions апп дээр шалгана** (утсаар, light ба dark) — нээхэд шууд тоглолт, хэл mn, нэг тоглолт дуусгах, үр дүнгийн дэлгэц дээр рекорд, Game Center/Records хуудсанд оноо харагдах, апп хаагаад нээхэд тоглолт үргэлжлэх. Хэрэглэгчийн хэлсэн үр дүнгээр засвар хийнэ; баталгаажаагүй зүйлийг "ажилласан" гэж тэмдэглэхгүй.
- [ ] **Step 5:** Service ID-г README-д тэмдэглэх (token-гүй), commit + push.

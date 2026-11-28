# «Сүрэг» Цэс + Найзтайгаа уралдах — хэрэгжүүлэх төлөвлөгөө

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ☰ цэс (дүрэм, оноо, рекорд, сэдэв, уралдах) болон Usions platform relay дээр ажилладаг 2–8 тоглогчийн 2 минутын уралдааныг нэмэх.

**Architecture:** Уралдааны логикийг DOM-гүй цэвэр модулиуд болгоно (`race/sequence`, `race/standings`, `race/lobby`, `race/session`), `node --test`-ээр fake transport болон fake цагтай шалгана. `session` нь `net` adapter-аар (`action/realtime/reportResult/on`) Usions-тай харьцана, `platform.js` тэр adapter-ийг гаргана. DOM давхарга (`menu.js`, `race/ui.js`) болон `main.js` нь горимуудыг (`solo` / `lobby` / `race` / `raceResults`) сэлгэнэ.

**Tech Stack:** Vanilla JS ES modules, Canvas 2D, Node 24 `node --test`, Usions SDK 2.41 (`Usion.game.*`).

**Spec:** `docs/superpowers/specs/2026-11-28-surag-menu-race-design.md` (өмнөх: `2026-11-28-surag-block-puzzle-design.md`)

## Global Constraints

- Build алхамгүй; `game/` шууд хостлогдоно. Гадны script зөвхөн Usions SDK.
- Нээхэд шууд solo тоглолт (`mode: 'single'`). Цэс зөвхөн ☰ товчоор.
- Горимыг `getLaunchParams().mode`-оор шийднэ, `roomId`-оор биш. Олон тоглогчийн handler-ууд **эхэнд нь** бүртгэгдэнэ (`Usion.game.on(...)` — олон listener, `connect()`-оос өмнө дуудаж болно).
- Зөвхөн бодит SDK: `Usion.game.connect/join/action/realtime/invite/reportResult/on/onRoomAssigned/saveState/loadState`, `Usion.getLaunchParams`, `Usion.claimBackButton`, `Usion.leaderboard.me/friends/top/submit`. `Usion.game.emit`, `Usion.ready` хориотой.
- Өрөөний код, өөрийн invite/share цонх, тоглоом доторх чат, дуу унтраах товч — хориотой.
- Өрөөний дээд хэмжээ **8**. Уралдаан **120 000 ms** + **3 000 ms** тоолуур; host тасарсан хүнийг **15 000 ms** хүлээнэ. `progress` realtime **250 ms** тутам.
- Уралдааны тавиур `n` нь зөвхөн `(seed, n)`-ээс; улирал `n` 0–2 Хавар, 3–5 Зун, 6–8 Намар, 9+ Өвөл.
- Эрэмбэ: оноо буурахаар; тэнцвэл ижил байр, `standings`-д roster дарааллаар; тэргүүн байр тэнцвэл `draw: true`; тасарсан тоглогч сүүлийн мэдэгдсэн оноогоор, `disconnected: true`.
- Уралдааны оноог клиент бүр `leaderboard.submit` хийнэ (рекорд). `reportResult` уралдаан бүрийн төгсгөлд host нэг удаа.
- Бүх цаг хугацааг `Date.now()` (wall clock)-оор — frame тоолохгүй (RN WebView-д `visibilitychange` байхгүй).
- Хэрэглэгчид харагдах бүх текст `i18n.js`-ээр (mn/en).
- Usions-д upload/update хийх, GitHub руу push — алхам бүрийн өмнө хэрэглэгчийн зөвшөөрөл. Token хэвлэхгүй, repo руу оруулахгүй.
- Commit мессеж `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`-оор төгсөнө.

## Review Focus

1. **Host уралдааны дундуур гарах** → guest-үүд гацахгүй, локал үр дүн "Host гарсан" шошготой. *Тест: Task 6 `host leaving mid-race gives guests local results`.*
2. **Утас уралдааны дундуур унтрах/background** (RN-д `visibilitychange` алга) → буцаж ирэхэд wall clock-оор хугацаа дууссаныг мэдэж `finished` илгээнэ. *Тест: Task 6 `clock jump past the end finishes once`.*
3. **Solo тоглолт чирэлттэй байх үед `onRoomAssigned`** → чирэлт цуцлагдана, solo хадгалагдана, хүлээлгийн өрөө. *Тест: Task 8 гараар (`?fakeRoom`), Task 6 `session starts in lobby with host role`.*
4. **Уралдаан явагдаж байхад шинэ хүн орж ирэх** (roster-т байхгүй) → "дараагийн уралдааныг хүлээж байна" (spectating), эвдрэхгүй. *Тест: Task 6 `late joiner not in roster spectates`.*
5. **Action давхар ирэх** (echo + sync replay) → `finished`/`results` нэг л удаа, `reportResult` нэг удаа. *Тест: Task 6 `duplicate finished and results are idempotent`.*

---

## Файлын бүтэц

```
game/js/theme.js          resolveTheme (цэвэр) + хадгалах
game/js/records.js        рекордын жагсаалт (results ба menu хуваалцана)
game/js/menu.js           ☰ цэс overlay: уралдах, рекорд, дүрэм, оноо, сэдэв
game/js/race/sequence.js  raceSeason(n), raceTray(seed, n)
game/js/race/standings.js computeStandings
game/js/race/lobby.js     хүлээлгийн өрөөний reducer + canStart
game/js/race/session.js   уралдааны төлөвийн машин (net adapter, fake цагтай тестлэгдэнэ)
game/js/race/ui.js        хүлээлгийн өрөө, тоолуур, онооны самбар, үр дүн (DOM)
game/js/game.js           (өөрчлөх) newRaceGame, race тавиур
game/js/platform.js       (өөрчлөх) launchedSolo, userId, net adapter, invite
game/js/main.js           (өөрчлөх) горим сэлгэх, ☰, fakeRoom dev hook
game/js/i18n.js           (өөрчлөх) шинэ текстүүд
tests/theme.test.js, tests/race-sequence.test.js, tests/standings.test.js, tests/lobby.test.js, tests/session.test.js, tests/game.test.js (+), tests/platform.test.js (+)
```

---

### Task 1: Сэдэв + рекордын жагсаалтыг салгах

**Files:**
- Create: `game/js/theme.js`, `game/js/records.js`
- Modify: `game/js/results.js` (жагсаалтыг `records.js`-ээс), `game/js/main.js` (`applyTheme` → `resolveTheme`)
- Test: `tests/theme.test.js`

**Interfaces:**
- Produces:
  - `THEME_PREFS = ['auto', 'light', 'dark']`
  - `resolveTheme(pref: string, hostTheme: 'light'|'dark'|null, prefersDark: boolean) -> 'light'|'dark'` — `pref` нь `light`/`dark` бол түүнийг; `auto` (эсвэл буруу утга) бол `hostTheme ?? (prefersDark ? 'dark' : 'light')`.
  - `THEME_KEY = 'surag.theme'` (утга нь `platform.save`-ээр)
  - `renderRecordList(container: HTMLElement, { platform, submission?: Promise, showMe?: boolean }) -> { refresh(): Promise<void> }` — Найзууд/Бүгд таб, мөр/аватар/профайл товч, loading/empty/error+retry (одоогийн `results.js`-ийн логик хэвээр). `showMe` үед дээр нь `leaderboard.me()`-ээс "Миний шилдэг · N-р байр".

- [ ] **Step 1: Failing test**

```js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { resolveTheme } from '../game/js/theme.js';
test('explicit preference wins', () => {
  assert.equal(resolveTheme('light', 'dark', true), 'light');
  assert.equal(resolveTheme('dark', 'light', false), 'dark');
});
test('auto follows host, then system', () => {
  assert.equal(resolveTheme('auto', 'dark', false), 'dark');
  assert.equal(resolveTheme('auto', null, true), 'dark');
  assert.equal(resolveTheme('auto', null, false), 'light');
  assert.equal(resolveTheme('bogus', null, true), 'dark');
});
```

- [ ] **Step 2: Run** `npm test` → FAIL (модуль алга).
- [ ] **Step 3:** `theme.js` хэрэгжүүлэх; `main.js`-ийн `applyTheme` нь `resolveTheme(themePref, hostTheme, prefersDark)` ашиглана, `themePref`-ийг эхлэхдээ `platform.load(THEME_KEY)`-оос.
- [ ] **Step 4:** `records.js`-д `results.js`-ийн `recordRow`/табууд/`loadBoards`-ийг шилжүүлж, `results.js` нь `renderRecordList`-ийг дуудна. `platform.myRank()` хэрэгтэй бол Task 7-д биш энд: `platform.serverRank(): Promise<{score, rank}|null>` (`leaderboard.me()`) нэмж, `tests/platform.test.js`-д `serverRank reads leaderboard.me` тест (RED→GREEN).
- [ ] **Step 5: Run** `npm test` → PASS. Гараар: `?fakeUsion=1` дээр тоглолт дуусгахад үр дүнгийн дэлгэц өмнөхтэй ижил (табууд, мөрүүд, Дахин тоглох).
- [ ] **Step 6: Commit** — `refactor: shared records list and theme preference`

---

### Task 2: ☰ Цэс

**Files:**
- Create: `game/js/menu.js`
- Modify: `game/index.html` (☰ товч HUD-д), `game/style.css`, `game/js/main.js`, `game/js/i18n.js`
- Test: `tests/i18n.test.js` (түлхүүрүүд хоёр хэлэнд — одоогийн тест автоматаар шалгана)

**Interfaces:**
- Consumes: `renderRecordList` (T1), `THEME_PREFS`, `THEME_KEY` (T1), `t` (i18n)
- Produces: `openMenu(root, { platform, inUsions: boolean, themePref, onThemeChange(pref), onRace(), onClose() }) -> { close() }`

  Цэсний дэлгэцүүд (нэг overlay, дотор нь "буцах"-тай дэд хуудас):
  - **Үндсэн:** `menuRace` (Usions-оос гадуур идэвхгүй + `raceNeedsUsions` тайлбар), `menuRecords`, `menuRules`, `menuScoring`, `menuTheme` (3 сегмент: `themeAuto`/`themeLight`/`themeDark`), том `menuContinue`.
  - **Рекорд:** `renderRecordList(..., { showMe: true })`; Usions-оос гадуур `best` + локал шилдэг.
  - **Дүрэм:** 4 алхам — `rule1`..`rule4` + `ruleIce`; алхам бүрт 96×64 жижиг canvas зураг (art.js-ийн `drawBlock`/`drawAnimal`/`drawIce`-ээр).
  - **Оноо:** хүснэгт — `scoreCell` (+1/нүд), `scoreLines` (10·n²), `scoreCombo` (×1 + 0.5·(комбо−1)), `scoreHerd` (50/мал, 5+ бол 100/мал), `scorePerfect` (+300), `scoreSeasons` (400 / 1000 / 1800, жил бүр ×1.6). Тоонуудыг `scoring.js`/`seasons.js`-ийн тогтмолуудаас уншина (гараар бичихгүй).
  - Нээгдэхэд тоглоом түр зогсоно (input хаагдана: `main` нь `menuOpen` үед `onDrop`-ийг үл тоох), хаахад үргэлжилнэ; цэс хадгалалтад нөлөөлөхгүй.
  - Usions дотор нээгдэх үед `Usion.claimBackButton(() => close/back)` — дэд хуудаснаас үндсэн рүү, үндсэнээс хаах; дахин нээх бүрт дахин claim (one-shot).
  - Бүх товч `<button>`, `aria-label`; overlay `role="dialog"`; нээгдэхэд эхний товч focus.

  **Exact copy (mn / en)** — `i18n.js`-д:

  | key | mn | en |
  |---|---|---|
  | menu | Цэс | Menu |
  | menuRace | Найзтайгаа уралдах | Race your friends |
  | raceNeedsUsions | Usions апп дотор нээнэ үү | Open in the Usions app |
  | menuRecords | Рекорд | Records |
  | menuRules | Дүрэм | How to play |
  | menuScoring | Оноо | Scoring |
  | menuTheme | Сэдэв | Theme |
  | themeAuto | Авто | Auto |
  | themeLight | Цайвар | Light |
  | themeDark | Бараан | Dark |
  | menuContinue | Үргэлжлүүлэх | Continue |
  | back | Буцах | Back |
  | myBest | Миний шилдэг | My best |
  | rankN | {n}-р байр | #{n} |
  | rule1 | Доорх дүрсийг чирээд талбарт тавь. | Drag a piece from the tray onto the board. |
  | rule2 | Мөр эсвэл баганыг дүүргэвэл арилж, оноо авна. | Fill a row or column to clear it and score. |
  | rule3 | Нэг мөрөнд ижил 3+ мал арилговол — Сүрэг! | Clear 3+ of the same animal at once — Herd! |
  | rule4 | Аль ч дүрс багтахгүй бол тоглолт дуусна. | When no piece fits, the game ends. |
  | ruleIce | Өвөл мөстэй нүд гарна — хоёр удаа арилгана. | In winter, icy cells need two clears. |
  | scoreCell | Тавьсан нүд бүр | Each placed cell |
  | scoreLines | Нэг дор n мөр/багана | n lines at once |
  | scoreCombo | Дараалсан арилгалт (комбо) | Back-to-back clears (combo) |
  | scoreHerd | Сүрэг: мал бүрт | Herd: per animal |
  | scorePerfect | Талбарыг бүрэн цэвэрлэх | Clearing the whole board |
  | scoreSeasons | Улирал солигдох оноо | Season thresholds |

- [ ] **Step 1:** i18n түлхүүрүүд нэмэх → `npm test` (`every key exists in both languages` PASS хэвээр байх ёстой; mn-д нэмээд en-д нэмээгүй үед FAIL болж байгааг нэг удаа харах).
- [ ] **Step 2:** `menu.js` + CSS (results overlay-ийн хэв маяг, хээтэй хүрээ) + `index.html`-д HUD-ийн зүүн талд `<button id="menu-btn" aria-label>☰</button>` (HUD `pointer-events:none`-ээс энэ товчийг чөлөөлөх).
- [ ] **Step 3:** `main.js` — ☰ → `openMenu`; `onThemeChange` → `platform.save(THEME_KEY, pref)` + `applyTheme`; `onRace` → Task 8 хүртэл `platform.invite()` (Task 7) байхгүй тул түр `console.info`.
- [ ] **Step 4: Гараар шалгах** (390×844, light+dark, `?fakeUsion=1` ба standalone): цэс нээх/хаах, тоглолт зогсож/үргэлжлэх, 4 дэд хуудас, сэдэв солиход шууд өөрчлөгдөж reload-ийн дараа хадгалагдсан, standalone-д уралдах идэвхгүй, рекорд хуудас. `npm test` → PASS.
- [ ] **Step 5: Commit** — `feat: hamburger menu with rules, scoring, records and theme`

---

### Task 3: Уралдааны тавиурын дараалал + race горимын тоглолт

**Files:**
- Create: `game/js/race/sequence.js`
- Modify: `game/js/game.js`
- Test: `tests/race-sequence.test.js`, `tests/game.test.js`

**Interfaces:**
- Consumes: `createRng` (rng.js), `makeTray` (generator.js)
- Produces:
  - `raceSeason(n: number) -> 0|1|2|3` — `n<3→0, n<6→1, n<9→2, else 3`
  - `raceTray(seed: number, n: number) -> Piece[3]` — `makeTray(createRng((seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0), { year: 0, season: raceSeason(n) }, null)`
  - `newRaceGame(seed) -> GameState` — `race: { seed, n: 0 }`, `tray = raceTray(seed, 0)`, `season = 0`, `year = 0`
  - `applyMove` (race үед): тавиур дүүрэхэд `n += 1`, `tray = raceTray(seed, n)`, `season = raceSeason(n)` (оноогоор биш), `year = 0`; бусад нь solo-той ижил. Solo-д `race` талбар байхгүй.
  - `serialize/deserialize`: `race` байвал `{seed:number, n:number}` гэж шалгана; буруу бол `null`.

- [ ] **Step 1: Failing tests**

```js
// tests/race-sequence.test.js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { raceTray, raceSeason } from '../game/js/race/sequence.js';
test('same seed and index give the same tray', () => {
  assert.deepEqual(raceTray(77, 4), raceTray(77, 4));
  assert.notDeepEqual(raceTray(77, 4), raceTray(77, 5));
  assert.notDeepEqual(raceTray(77, 0), raceTray(78, 0));
});
test('season follows tray index', () => {
  assert.deepEqual([0, 2, 3, 5, 6, 8, 9, 40].map(raceSeason), [0, 0, 1, 1, 2, 2, 3, 3]);
});
test('ice only from tray 9 on', () => {
  for (let n = 0; n < 9; n++) for (let s = 1; s < 20; s++) assert.ok(raceTray(s, n).every(p => p.tokens.every(t => !t.ice)));
  assert.ok(Array.from({ length: 40 }, (_, s) => raceTray(s, 9)).flat().some(p => p.tokens.some(t => t.ice)));
});
```

```js
// tests/game.test.js (нэмэх)
import { newRaceGame } from '../game/js/game.js';
import { raceTray } from '../game/js/race/sequence.js';
test('race game deals tray n from the seed regardless of play', () => {
  let a = newRaceGame(5);
  const dotTray = [dot(), dot(), dot()];
  a = { ...a, tray: dotTray };
  a = applyMove(a, 0, 7, 0).state; a = applyMove(a, 1, 7, 2).state;
  const r = applyMove(a, 2, 7, 4);
  assert.equal(r.state.race.n, 1);
  assert.deepEqual(r.state.tray, raceTray(5, 1));
});
test('race season comes from tray index, not score', () => {
  const s = { ...newRaceGame(5), race: { seed: 5, n: 2 }, tray: [dot(), null, null], score: 5000 };
  const r = applyMove(s, 0, 7, 0);
  assert.equal(r.state.season, 1); assert.equal(r.state.year, 0);
  assert.ok(r.events.some(e => e.type === 'season' && e.season === 1));
});
test('race state survives serialize and rejects bad race field', () => {
  const s = newRaceGame(9);
  assert.deepEqual(deserialize(JSON.parse(JSON.stringify(serialize(s)))), s);
  assert.equal(deserialize({ ...serialize(s), race: { seed: 'x' } }), null);
});
```

- [ ] **Step 2: Run** → FAIL. **Step 3:** хэрэгжүүлэх. **Step 4: Run** → PASS (solo тестүүд хэвээр).
- [ ] **Step 5: Commit** — `feat: deterministic race trays and race game mode`

---

### Task 4: Эрэмбэ (standings)

**Files:**
- Create: `game/js/race/standings.js`
- Test: `tests/standings.test.js`

**Interfaces:**
- Produces: `computeStandings(roster: string[], finishes: Record<string, number>, lastProgress: Record<string, number>) -> { rows: Array<{ id, score, place, disconnected }>, order: string[], scores: Record<string, number>, draw: boolean, winnerId: string|null }`
  - Оноо = `finishes[id]` байвал түүнийг, үгүй бол `lastProgress[id] ?? 0` + `disconnected: true`.
  - Эрэмбэ буурахаар; тэнцвэл roster дараалал; `place` нь ижил онооны хувьд ижил (1,1,3).
  - Тэргүүн оноотой хүн ≥2 бол `draw: true`, `winnerId: null`; үгүй бол `winnerId = order[0]`.

- [ ] **Step 1: Failing tests**

```js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { computeStandings } from '../game/js/race/standings.js';
test('orders by score with roster tie order and shared places', () => {
  const s = computeStandings(['a', 'b', 'c', 'd'], { a: 50, b: 80, c: 50, d: 10 }, {});
  assert.deepEqual(s.order, ['b', 'a', 'c', 'd']);
  assert.deepEqual(s.rows.map(r => r.place), [1, 2, 2, 4]);
  assert.equal(s.winnerId, 'b'); assert.equal(s.draw, false);
  assert.deepEqual(s.scores, { a: 50, b: 80, c: 50, d: 10 });
});
test('tied top score is a draw', () => {
  const s = computeStandings(['a', 'b'], { a: 70, b: 70 }, {});
  assert.equal(s.draw, true); assert.equal(s.winnerId, null);
});
test('missing finisher uses last progress and is marked disconnected', () => {
  const s = computeStandings(['a', 'b', 'c'], { a: 40 }, { b: 90 });
  assert.deepEqual(s.order, ['b', 'a', 'c']);
  assert.equal(s.rows[0].disconnected, true); assert.equal(s.winnerId, 'b');
  assert.equal(s.rows[2].score, 0); assert.equal(s.rows[2].disconnected, true);
});
```

- [ ] **Step 2: Run** → FAIL. **Step 3:** хэрэгжүүлэх. **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat: race standings with ties and disconnects`

---

### Task 5: Хүлээлгийн өрөөний reducer

**Files:**
- Create: `game/js/race/lobby.js`
- Test: `tests/lobby.test.js`

**Interfaces:**
- Produces:
  - `LobbyState = { present: string[], info: Record<string, {name, avatar, ready}>, hostId: string|null }`
  - `lobbyInit(hostId: string|null) -> LobbyState`
  - `lobbyReduce(state, ev) -> LobbyState` — `ev`:
    - `{ type: 'roster', playerIds }` (onJoined / onPlayerJoined / onPlayerLeft-ийн `player_ids`) → `present = playerIds` (дараалал хадгалагдана), `hostId = playerIds[0] ?? hostId`
    - `{ type: 'left', playerId }` → present-ээс хасах
    - `{ type: 'info', playerId, name, avatar, ready }` → info шинэчлэх (present-д байхгүй ч хадгална)
    - `{ type: 'resetReady' }` → бүх `ready=false`
  - `readyPlayers(state) -> string[]` — present дарааллаар, `info[id]?.ready`
  - `canStart(state, myId) -> boolean` — `myId === hostId && present.length >= 2 && present.every(id => info[id]?.ready)`

- [ ] **Step 1: Failing tests**

```js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { lobbyInit, lobbyReduce, readyPlayers, canStart } from '../game/js/race/lobby.js';
const r = (s, ...evs) => evs.reduce(lobbyReduce, s);
test('host can start only when 2+ present and all ready', () => {
  let s = r(lobbyInit(null), { type: 'roster', playerIds: ['h', 'g'] });
  assert.equal(s.hostId, 'h'); assert.equal(canStart(s, 'h'), false);
  s = r(s, { type: 'info', playerId: 'h', name: 'H', avatar: null, ready: true }, { type: 'info', playerId: 'g', name: 'G', avatar: null, ready: true });
  assert.equal(canStart(s, 'h'), true); assert.equal(canStart(s, 'g'), false);
  assert.deepEqual(readyPlayers(s), ['h', 'g']);
});
test('a newcomer who is not ready blocks start; leaving unblocks', () => {
  let s = r(lobbyInit(null), { type: 'roster', playerIds: ['h', 'g'] },
    { type: 'info', playerId: 'h', ready: true }, { type: 'info', playerId: 'g', ready: true },
    { type: 'roster', playerIds: ['h', 'g', 'n'] });
  assert.equal(canStart(s, 'h'), false);
  s = r(s, { type: 'left', playerId: 'n' });
  assert.equal(canStart(s, 'h'), true);
});
test('info arriving before roster is kept; resetReady clears', () => {
  let s = r(lobbyInit(null), { type: 'info', playerId: 'g', name: 'G', ready: true }, { type: 'roster', playerIds: ['h', 'g'] });
  assert.equal(s.info.g.ready, true);
  s = r(s, { type: 'resetReady' });
  assert.equal(s.info.g.ready, false);
});
test('alone in the room cannot start', () => {
  const s = r(lobbyInit(null), { type: 'roster', playerIds: ['h'] }, { type: 'info', playerId: 'h', ready: true });
  assert.equal(canStart(s, 'h'), false);
});
```

- [ ] **Step 2: Run** → FAIL. **Step 3:** хэрэгжүүлэх. **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat: waiting hall reducer`

---

### Task 6: Уралдааны session (төлөвийн машин)

**Files:**
- Create: `game/js/race/session.js`
- Test: `tests/session.test.js`

**Interfaces:**
- Consumes: `lobbyInit/lobbyReduce/canStart/readyPlayers` (T5), `computeStandings` (T4)
- Produces:
  - `RACE_MS = 120000`, `COUNTDOWN_MS = 3000`, `STRAGGLER_MS = 15000`, `PROGRESS_MS = 250`
  - `Net = { myId: string, action(type, data): Promise, realtime(type, data): void, reportResult(result): void, on(event: 'action'|'realtime'|'roster'|'left', cb): void, invite(): Promise }` — `action` callback нь `{ playerId, type, data }`; `roster` нь `{ playerIds }`; `left` нь `{ playerId, playerIds? }`.
  - `createRaceSession({ net, me: {name, avatar}, now = Date.now, onChange }) -> Session`
  - `Session`:
    - `view() -> { phase: 'lobby'|'countdown'|'racing'|'waiting'|'results'|'spectating', lobby: LobbyState, isHost, canStart, round, seed, roster, startAt, endsAt, scores: Record<id,number>, results: {standings, hostGone}|null }`
    - `setReady(bool)` → `realtime('player_info', {name, avatar, ready})` + local reduce
    - `roster` event бүрт (хэн нэгэн орж ирэх бүрт) өөрийн `player_info`-г **дахин** илгээнэ — хоцорч ирсэн хүн өмнөхийг алдсан; `realtime` `player_info` ирэхэд `lobbyReduce({type:'info', ...})`; `realtime` `progress` ирэхэд тухайн round-д `lastProgress[playerId] = score`.
    - `start()` (host, `canStart` үед) → `action('start', { seed: random uint32, players: readyPlayers, round: round + 1 })`
    - `progress(score, alive)` → 250 ms-ээс олон биш `realtime('progress', {score, alive, round})`
    - `finish(score)` → тухайн round-д нэг л удаа `action('finished', {score, round})`
    - `tick()` → `now()`-оор фаз шилжүүлэх: countdown → racing (`startAt + COUNTDOWN_MS`); racing үед `now >= endsAt` бол `onTimeUp` callback (main нь `finish(score)` дуудна); host: бүх roster `finished` эсвэл `now >= endsAt + STRAGGLER_MS` → `results` (нэг удаа)
    - `rematch()` → `phase='lobby'`, `resetReady`, `results=null`
    - `onTimeUp(cb)`
  - Action боловсруулалт (бүх клиент, echo орно, idempotent):
    - `start {seed, players, round}`: `round > state.round` үед л; `roster = players`, `startAt = now() + COUNTDOWN_MS`, `endsAt = startAt + RACE_MS`; `myId ∉ players` бол `phase='spectating'`, үгүй бол `countdown`.
    - `finished {score, round}`: тухайн round-д `finishes[playerId]` анх удаа л бичнэ.
    - `results {standings, round}`: тухайн round-д анх удаа л `phase='results'`.
  - Host `results`: `computeStandings(roster, finishes, lastProgress)` → `action('results', {standings, round})` + `net.reportResult(standings.draw ? {draw: true, standings: standings.order, scores: standings.scores, metric: 'оноо'} : {winnerId, standings: order, scores, metric: 'оноо'})` — round бүрт нэг удаа.
  - `left {playerId}` == host ба phase нь `results` биш → `phase='results'`, `results = { standings: computeStandings(roster, finishes, lastProgress), hostGone: true }` (reportResult **дуудахгүй**).

- [ ] **Step 1: Failing tests** — `tests/session.test.js`-д fake сүлжээ: нэг `hub` олон `Net` үүсгэнэ, `action` нь бүх гишүүнд (өөрт нь echo) `{playerId, type, data}` хүргэнэ; `realtime` нь өөрөөс бусдад; `reportResult` нь `hub.reports`-д бичнэ; fake цаг `let t = 0; const now = () => t;`.

```js
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { createRaceSession, RACE_MS, COUNTDOWN_MS, STRAGGLER_MS } from '../game/js/race/session.js';

function makeHub() {
  const members = new Map(); const reports = [];
  const hub = { reports, members,
    join(id) {
      const ls = { action: [], realtime: [], roster: [], left: [] };
      const net = { myId: id,
        async action(type, data) { for (const m of members.values()) m.ls.action.forEach(cb => cb({ playerId: id, type, data })); return { success: true }; },
        realtime(type, data) { for (const [mid, m] of members) if (mid !== id) m.ls.realtime.forEach(cb => cb({ playerId: id, type, data })); },
        reportResult(r) { reports.push({ from: id, r }); },
        on(ev, cb) { ls[ev].push(cb); },
        async invite() { return { success: true }; } };
      members.set(id, { net, ls });
      const ids = [...members.keys()];
      for (const m of members.values()) m.ls.roster.forEach(cb => cb({ playerIds: ids }));
      return net;
    },
    leave(id) { members.delete(id); const ids = [...members.keys()]; for (const m of members.values()) m.ls.left.forEach(cb => cb({ playerId: id, playerIds: ids })); },
    redeliver(type, data, from) { for (const m of members.values()) m.ls.action.forEach(cb => cb({ playerId: from, type, data })); },
  };
  return hub;
}
const flush = () => new Promise(r => setImmediate(r));

async function twoPlayers() {
  let t = 1000; const now = () => t;
  const hub = makeHub();
  const h = createRaceSession({ net: hub.join('h'), me: { name: 'H' }, now });
  const g = createRaceSession({ net: hub.join('g'), me: { name: 'G' }, now });
  for (const m of hub.members.values()) m.ls.roster.forEach(cb => cb({ playerIds: ['h', 'g'] }));
  h.setReady(true); g.setReady(true); await flush();
  return { hub, h, g, setT: v => { t = v; }, getT: () => t };
}

test('session starts in lobby with host role', async () => {
  const { h, g } = await twoPlayers();
  assert.equal(h.view().phase, 'lobby'); assert.equal(h.view().isHost, true);
  assert.equal(g.view().isHost, false); assert.equal(h.view().canStart, true);
});

test('start puts both in countdown then racing on the clock', async () => {
  const { h, g, setT, getT } = await twoPlayers();
  h.start(); await flush();
  assert.equal(g.view().phase, 'countdown'); assert.deepEqual(g.view().roster, ['h', 'g']);
  assert.equal(h.view().seed, g.view().seed);
  setT(getT() + COUNTDOWN_MS); h.tick(); g.tick();
  assert.equal(g.view().phase, 'racing');
});

test('all finished -> results once and one reportResult from host', async () => {
  const { hub, h, g, setT, getT } = await twoPlayers();
  h.start(); await flush(); setT(getT() + COUNTDOWN_MS); h.tick(); g.tick();
  h.finish(120); g.finish(90); await flush(); h.tick(); await flush();
  assert.equal(g.view().phase, 'results');
  assert.deepEqual(g.view().results.standings.order, ['h', 'g']);
  assert.equal(hub.reports.length, 1); assert.equal(hub.reports[0].from, 'h');
  assert.equal(hub.reports[0].r.winnerId, 'h');
});

test('duplicate finished and results are idempotent', async () => {
  const { hub, h, g, setT, getT } = await twoPlayers();
  h.start(); await flush(); setT(getT() + COUNTDOWN_MS); h.tick();
  h.finish(50); h.finish(999); g.finish(40); await flush();
  hub.redeliver('finished', { score: 777, round: 1 }, 'g'); h.tick(); h.tick(); await flush();
  assert.equal(hub.reports.length, 1);
  assert.deepEqual(hub.reports[0].r.scores, { h: 50, g: 40 });
});

test('clock jump past the end finishes once', async () => {
  const { h, g, setT, getT } = await twoPlayers();
  let ups = 0; g.onTimeUp(() => ups++);
  h.start(); await flush();
  setT(getT() + COUNTDOWN_MS + RACE_MS + 60000); g.tick(); g.tick();
  assert.equal(ups, 1);
});

test('straggler timeout ranks missing player by last progress', async () => {
  const { hub, h, g, setT, getT } = await twoPlayers();
  h.start(); await flush(); setT(getT() + COUNTDOWN_MS); h.tick(); g.tick();
  g.progress(300, true); await flush();
  h.finish(100); await flush();
  setT(getT() + RACE_MS + STRAGGLER_MS); h.tick(); await flush();
  assert.equal(hub.reports.length, 1);
  assert.equal(hub.reports[0].r.winnerId, 'g');
  assert.equal(h.view().results.standings.rows[0].disconnected, true);
});

test('host leaving mid-race gives guests local results', async () => {
  const { hub, h, g, setT, getT } = await twoPlayers();
  h.start(); await flush(); setT(getT() + COUNTDOWN_MS); g.tick();
  hub.leave('h'); await flush();
  assert.equal(g.view().phase, 'results'); assert.equal(g.view().results.hostGone, true);
  assert.equal(hub.reports.length, 0);
});

test('late joiner not in roster spectates', async () => {
  const { hub, h } = await twoPlayers();
  h.start(); await flush();
  const late = createRaceSession({ net: hub.join('n'), me: { name: 'N' }, now: () => 0 });
  hub.redeliver('start', { seed: h.view().seed, players: ['h', 'g'], round: 1 }, 'h'); await flush();
  assert.equal(late.view().phase, 'spectating');
});

test('rematch returns to lobby with ready cleared and next round number', async () => {
  const { h, g, setT, getT } = await twoPlayers();
  h.start(); await flush(); setT(getT() + COUNTDOWN_MS); h.tick(); g.tick();
  h.finish(1); g.finish(2); await flush(); h.tick(); await flush();
  h.rematch(); g.rematch();
  assert.equal(h.view().phase, 'lobby'); assert.equal(h.view().canStart, false);
  h.setReady(true); g.setReady(true); await flush(); h.start(); await flush();
  assert.equal(g.view().round, 2); assert.equal(g.view().phase, 'countdown');
});
```

- [ ] **Step 2: Run** → FAIL. **Step 3:** `session.js` хэрэгжүүлэх. **Step 4: Run** `npm test` → PASS.
- [ ] **Step 5: Commit** — `feat: race session state machine`

---

### Task 7: Platform — олон тоглогчийн холболт

**Files:**
- Modify: `game/js/platform.js`
- Test: `tests/platform.test.js`

**Interfaces:**
- Consumes: SDK `Usion.getLaunchParams`, `Usion.game.{connect, join, on, action, realtime, reportResult, invite, isMultiplayer, onRoomAssigned}`
- Produces (Platform-д нэмэгдэнэ):
  - `userId() -> string|null`, `me() -> {name, avatar}` (config-оос)
  - `launchedSolo() -> boolean` — `getLaunchParams().mode === 'single'` → true; `'multiplayer'` → false; дараа нь `!game.isMultiplayer()`; эцэст нь `roomId` байхгүй эсвэл `/^standalone[_-]/i`.
  - `roomId() -> string|null` (`config.roomId`)
  - `onRoom(cb)` — `Usion.game.onRoomAssigned`-ийг **ready-ээс өмнө** бүртгэж, ирэхэд `cb({roomId})`.
  - `joinRoom(roomId) -> Promise<Net>` — `game.on('action'|'realtime'|'joined'|'player_joined'|'player_left')`-ийг `connect()`-оос өмнө бүртгэнэ; `await connect(); await join(roomId)`; SDK event-үүдийг `Net` хэлбэрт хувиргана: action `{player_id, action_type, action_data}` → `{playerId, type, data}`; joined/player_joined `{player_ids}` → `roster`; player_left → `left`.
  - `invite() -> Promise<{success}>` — `Usion.game.invite({ maxPlayers: 8 })`, Usions-оос гадуур `{success:false}`.
  - `leaveRoom()` — `Usion.game.leave()` (алдааг залгина).
  - `saveRoomState(obj)` / `loadRoomState() -> obj|null` — `Usion.game.saveState/loadState` (тоглогч+өрөөгөөр түлхүүрлэгдсэн, төхөөрөмжийн локал); Usions-оос гадуур no-op / `null`.

- [ ] **Step 1: Failing tests** (`fakeUsion`-д `getLaunchParams`, `game` fake нэмж)

```js
test('launchedSolo follows launch mode, not roomId', async () => {
  const u = fakeUsion(); u.getLaunchParams = () => ({ mode: 'single', roomId: 'r1' });
  const p = createPlatform({ usion: u, local: memLocal(), timeoutMs: 50 }); await p.ready;
  assert.equal(p.launchedSolo(), true);
  u.getLaunchParams = () => ({ mode: 'multiplayer', roomId: 'r1' });
  assert.equal(p.launchedSolo(), false);
});
test('joinRoom registers handlers before connect and maps events to Net', async () => {
  const order = []; const handlers = {};
  const u = fakeUsion();
  u.game = { on: (ev, cb) => { order.push('on:' + ev); handlers[ev] = cb; }, connect: async () => order.push('connect'), join: async () => order.push('join'),
    action: async () => ({ success: true }), realtime() {}, reportResult() {}, invite: async () => ({ success: true }) };
  const p = createPlatform({ usion: u, local: memLocal(), timeoutMs: 50 }); await p.ready;
  const net = await p.joinRoom('r1');
  assert.ok(order.indexOf('connect') > order.indexOf('on:action'));
  const got = []; net.on('action', a => got.push(a));
  handlers.action({ player_id: 'x', action_type: 'start', action_data: { round: 1 } });
  assert.deepEqual(got, [{ playerId: 'x', type: 'start', data: { round: 1 } }]);
  const rs = []; net.on('roster', r => rs.push(r)); handlers.player_joined({ player_id: 'y', player_ids: ['x', 'y'] });
  assert.deepEqual(rs, [{ playerIds: ['x', 'y'] }]);
});
test('room state helpers are no-ops outside Usions', async () => {
  const p = createPlatform({ usion: undefined, local: memLocal(), timeoutMs: 10 }); await p.ready;
  p.saveRoomState({ a: 1 });
  assert.equal(p.loadRoomState(), null);
});
test('invite outside Usions is a no-op', async () => {
  const p = createPlatform({ usion: undefined, local: memLocal(), timeoutMs: 10 }); await p.ready;
  assert.deepEqual(await p.invite(), { success: false });
});
```

- [ ] **Step 2: Run** → FAIL. **Step 3:** хэрэгжүүлэх. **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat: platform multiplayer plumbing`

---

### Task 8: Уралдааны UI + main холболт + fakeRoom

**Files:**
- Create: `game/js/race/ui.js`
- Modify: `game/js/main.js`, `game/js/i18n.js`, `game/style.css`, `game/js/menu.js` (`onRace`)

**Interfaces:**
- Consumes: `Session` (T6), `Net` / `platform.joinRoom/onRoom/launchedSolo/invite/me` (T7), `newRaceGame` (T3), `openMenu` (T2), `renderRecordList` (T1)
- Produces:
  - `createRaceUI(root, { onReady(bool), onStart(), onInvite(), onLeave(), onRematch() }) -> { render(view, { names, myId, myScore }), destroy() }` — фазаар: `lobby` (тоглогчдын жагсаалт: аватар, нэр, host 👑, ✓ бэлэн; доор `БЭЛЭН` toggle, host-д `Эхлэх` (идэвхгүй бол "Бүгд бэлэн болохыг хүлээж байна"), guest-д "Host эхлүүлэхийг хүлээж байна…", `Найз нэмэх`, `Ганцаараа тоглох`), `countdown` (том 3-2-1), `racing`/`waiting` (дээд талд жижиг онооны самбар: байр, нэр, оноо, үлдсэн хугацаа `mm:ss`; `waiting` үед "Бусдыг хүлээж байна…"), `results` (байр, нэр, оноо, `disconnected` шошго, `hostGone` бол "Host гарсан", `Дахин` / `Гарах`), `spectating` ("Уралдаан явагдаж байна — дараагийнхыг хүлээнэ үү").
  - `main.js` горимууд: `mode = 'solo' | 'room'`. `room` үед canvas нь `raceState`-ийг (`newRaceGame(view.seed)`) зурна; solo `state` хадгалагдсан хэвээр.
  - Холболт:
    - Эхлэлд: `platform.onRoom(...)` болон launch: `!platform.launchedSolo() && platform.roomId()` бол шууд `enterRoom(roomId)`.
    - `enterRoom`: `input.cancel()`, solo-г хадгалах (`saveGame`), `net = await platform.joinRoom(roomId)`, `session = createRaceSession({net, me: platform.me()})`, `mode='room'`, 250 ms-ийн `setInterval(session.tick)`.
    - Racing үед `onDrop` нь `raceState`-д `applyMove`; оноо өөрчлөгдөх бүрт `session.progress(score, !over)`; `raceState.over` эсвэл `onTimeUp` → `session.finish(raceState.score)` + `platform.submitScore(raceState.score)`.
    - Нүүдэл бүрийн дараа `platform.saveRoomState({ round, seed, game: serialize(raceState), finished })`. `enterRoom` дээр `loadRoomState()` нь ижил `round`/`seed`-тэй бол `raceState`-ийг сэргээнэ (WebView дахин ачаалагдсан үед); `finished` бол дахин тоглуулахгүй.
    - `Гарах`/`Ганцаараа тоглох` → `Usion.game.leave()` (platform-оор), `mode='solo'`, solo тоглолт сэргэнэ.
    - Цэсний `menuRace` → `platform.invite()` (SDK өрөө үүсгэж `onRoomAssigned` дуудна).
  - Dev hook (`localhost` + `?fakeRoom=N`, N=2..8): Task 6-ийн hub-тай ижил in-memory сүлжээ, `N-1` bot нь автоматаар бэлэн болж, 400–900 ms тутам санамсаргүй оноо нэмж `progress` илгээж, хугацаа дуусахад `finish` хийнэ. Тоглогч host.

  **Exact copy (i18n):** `lobbyTitle` Уралдааны өрөө / Race room · `ready` Бэлэн / Ready · `notReady` Бэлэн биш / Not ready · `start` Эхлэх / Start · `waitAllReady` Бүгд бэлэн болохыг хүлээж байна / Waiting for everyone to be ready · `waitHost` Host эхлүүлэхийг хүлээж байна… / Waiting for the host to start… · `addFriend` Найз нэмэх / Invite friends · `playSolo` Ганцаараа тоглох / Play solo · `waitOthers` Бусдыг хүлээж байна… / Waiting for the others… · `raceOver` Уралдаан дууслаа / Race over · `disconnected` тасарсан / disconnected · `hostGone` Host гарсан / Host left · `rematch` Дахин / Rematch · `leave` Гарах / Leave · `spectating` Уралдаан явагдаж байна — дараагийнхыг хүлээнэ үү / A race is on — wait for the next one · `winner` Ялагч / Winner · `draw` Тэнцээ / Draw

- [ ] **Step 1:** i18n түлхүүрүүд → `npm test` PASS.
- [ ] **Step 2:** `race/ui.js` + CSS.
- [ ] **Step 3:** `main.js` холболт + fakeRoom hook.
- [ ] **Step 4: Гараар шалгах** (390×844, light+dark):
  - `?fakeRoom=3`: хүлээлгийн өрөө → БЭЛЭН → Эхлэх → 3-2-1 → тоглох, онооны самбар хөдлөх → 2 мин (dev-д `?raceMs=20000` override, зөвхөн localhost) → хүлээх → үр дүн → Дахин → өрөө → Гарах → solo тоглолт өмнөх байдлаараа.
  - Solo тоглолт дундуур, чирж байх үед fakeRoom-ийн `onRoom`-ийг гараар дуудахад (`window.__surag.fakeAssign()`) чирэлт цуцлагдаж, өрөө нээгдэх.
  - Консолд алдаагүй. `npm test` → PASS.
- [ ] **Step 5: Commit** — `feat: race UI, room flow and fake room dev hook`

---

### Task 9: Usions-д шинэчлэх (**хэрэглэгчийн зөвшөөрлөөр**) + хоёр утсаар шалгах

**Files:**
- Modify: `docs/usions-registration.md` (шинэ талбарууд, шалгах жагсаалт)
- Scratchpad: `release/registration.json`-д `tags: ["game","iframe","multiplayer"]`, `max_players: 8`, `realtime: {"connection_mode":"platform","connection_transport":"websocket"}` нэмэх (leaderboard хэвээр).

- [ ] **Step 1:** `npm test` → PASS; `git grep -n "Usion.game.emit\|Usion.ready\|Usion.user.info"` → хоосон.
- [ ] **Step 2: Хэрэглэгчээс зөвшөөрөл** — "Шинэ хувилбарыг upload хийж `service-087912d2`-г multiplayer болгон шинэчлэх үү?"
- [ ] **Step 3:** skill хавтаснаас: `python -I -X utf8 scripts/registry.py upload <repo>/game --output release/deployment.json` → `check-hosting` → `update service-087912d2 release/registration.json --deployment release/deployment.json --icon icon.png` → `verify service-087912d2` (tags-д `multiplayer`, `game_config.max_players == 8`, `realtime.connection_mode == 'platform'`, leaderboard хэвээр).
- [ ] **Step 4:** Hosted URL-ийг браузерт ачаалж консол цэвэр эсэх.
- [ ] **Step 5: Хэрэглэгч найзтайгаа хоёр утсаар шалгана** (баримтад жагсаалт): цэс → Найзтайгаа уралдах → урилга чатад очих → найз карт дарж хүлээлгийн өрөөнд орох → хоёулаа БЭЛЭН → Эхлэх → 2 мин → үр дүн хоёуланд ижил → чатад үр дүнгийн карт → Дахин → нэг утсыг уралдааны дундуур 10 сек background болгоод буцах → Гарах → solo үргэлжлэх. Хэрэглэгчийн хэлсэн үр дүнгээр засна; бодитоор харагдаагүй зүйлийг "ажилласан" гэж тэмдэглэхгүй.
- [ ] **Step 6: Commit + (зөвшөөрлөөр) push** — `docs: multiplayer registration and two-phone checklist`

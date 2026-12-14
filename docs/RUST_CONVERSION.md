# Rust conversion (game logic → Rust/WASM)

The game's logic moves from `src/js` into the Rust crate `crates/ds-core`,
compiled to WASM with `wasm-bindgen` (`npm run build:rust`, run automatically
before `dev`, `build` and `test`). The browser keeps a thin JS/HTML/CSS shell:
rendering (Pixi/Three/Chart.js), DOM UI and browser APIs stay in JS.

## How a module is ported (one stacked PR each)

1. Copy the original JS into `test/parity/reference/` (frozen, never edited).
2. Port the logic to a pure Rust module in `crates/ds-core/src/`, with Rust unit tests.
3. Export it in `crates/ds-core/src/wasm.rs`; re-export from `src/js/wasm/core.js`.
4. Replace the JS module body with a thin wrapper (JS argument coercion only).
5. Add `test/parity/<module>.parity.test.js`: thousands of seeded inputs through
   the reference JS and the Rust/WASM version, compared exactly.
6. Extend `test/e2e/smoke.spec.js` so the built game exercises the port in Chromium.

CI (`.github/workflows/build.yml`): `cargo fmt/clippy -D warnings/test/audit`,
lint, production build, Playwright smoke test, full vitest suite with parity.

## Module map and status

| Area | Size | Plan | Status |
|---|---|---|---|
| `utils/dataFormat.js` | 50 lines | Rust `data_format` | **Ported** (PR 1) |
| `game/BankSystem.js` | 230 lines | Rust `bank` (rules); JS keeps state object, dates, messages | **Ported** (PR 2) |
| `game/EconomySystem.js` | 555 lines | Rust `economy_system` (grading, pay, rep, tax, living costs); JS reads facts from game objects, keeps promotion event | **Ported** (PR 4) |
| `game/LegalSystem.js` | 175 lines | Rust `legal_system` (license/lawyer catalogs, purchase checks, weekly audit, issue severity); JS keeps the license map, issue log, messages and save/load | **Ported** (PR 5) |
| `game/Housing.js` | 108 lines | Rust `housing` (home ladder, buying, weekly rent); JS keeps the labels (`toLocaleString`) and game-state writes | **Ported** (PR 6) |
| `game/CrimeSystem.js` | 286 lines | Rust `crime` (risk and rolls, heat, investigations, arrests, payouts); JS keeps stock-market/money/ethics side effects and messages in the original order | **Ported** (PR 7) |
| `game/Portfolio.js` | 140 lines | Rust `portfolio` (schema version, migration decision, stars/score rounding, 100-entry cap, filter, domains, stats); JS keeps the input coercion, chart-config copy, entry key order, export JSON and the modal. | **Ported** (PR 9) |
| `game/JobSystem.js` | 548 lines | Rust `jobs` (category ladder/level, task reach, skill factor, quality clamp, pay, XP, reputation for and owed); JS keeps the catalog data, per-instance state (currentJob, activeTasks, completedTasks), characterStats/gameState effects and grantWorkReward | **Ported** (PR 10, partial: catalog data stays JS) |
| `game/work/workRewards.js` | 34 lines | Rust `work_rewards` (money, weekly income, lifetime earnings, reputation floor at 0; returns only the fields that change); JS writes them back to gameState | **Ported** (PR 11) |
| `game/AchievementSystem.js` | 109 lines | Rust `achievements` (the nine unlock conditions and which are newly earned); JS keeps names/descriptions, saved-list cleanup, timestamps and badge rendering | **Ported** (PR 12) |
| `game/TimeManager.js` | 330 lines | Rust `time` (calendar day step with month/year/week boundaries and energy refill, energy use/restore/drain/check, action-fits-day check, save-load clamping); JS keeps the slot loop, sleep, event objects, date strings and the month/year helpers | **Ported** (PR 13, partial) |
| `game/CharacterStats.js` | 537 lines | Rust `character` (XP curve and level-up loop with max-level cap, ethics clamp and alignment, derived bonuses, starter stat clamp, effect values and unlock thresholds, training XP gain); JS keeps the stat catalog, visuals, training activities, effect tables and save-load copy | **Ported** (PR 14 and 15, partial) |
| `game/EducationSystem.js` | 256 lines | Rust `education` (course + question catalog, degrees, pass marks, enrollment checks, course/degree rewards, degree progress, save normalisation); JS keeps progress, stats/news/toast side effects and messages | **Ported** (PR 8) |
| `utils/PositioningHelper.js`, `utils/PositioningVerifier.js` | 276 lines | Rust `positioning` (grid detection, 0-29 location bounds, same-cell conflict search); JS keeps the DOM style checks, report assembly and `isPositioningCorrect` | **Ported** (#3137) |
| `utils/NPCImageMapper.js` | 146 lines | Rust `npc_image` (int32 hash over UTF-16 units, variant %10, placeholder colour %7); JS keeps the image/id lookups, type map, missing-asset check and SVG text | **Ported** (#3138) |
| `game/UnifiedMapSystem.js` | 724 lines | Rust `unified_map` (grid-to-screen scale, zone rects, grass cells, road offsets); JS keeps all PIXI drawing | **Ported** (#3129, partial) |
| `game/IntroSystem.js` | 459 lines | Rust `intro` (starter weekly pay with the freelance roll, video volume clamp); JS keeps coercion, the hire guard, DOM, video and timers | **Ported** (#3130, partial) |
| `game/LocationBackgroundSystem.js` | 255 lines | Rust `location_background` (type categories, housing/office variants, per-location variant order); JS keeps the gradient table and property reads | **Ported** (#3131) |
| `game/WorldMap.js` | 812 lines | Rust `world_map` (vehicle/stat/reputation/money gates, fallback trip slots, upgrade rule, sale price, safe file id); JS keeps tables, caches, `Number()` coercion and non-numeric comparisons | **Ported** (#3132, partial) |
| `game/QuotronTicker.js`, `game/DayNightCycle.js` | 218 lines | Rust `quotron_ticker`, `day_night` (change style/percent, scroll wrap/step, slot-to-look); JS keeps DOM, animation frames, `toFixed(2)` | **Ported** (#3133, partial) |
| `store/gameStore.js` | 292 lines | Rust `game_store` (money floor, rank cap, software multipliers, progress clamp); JS keeps zustand/persist, RANKS lookups, `toFixed`, `includes()` | **Ported** (#3134, partial) |
| `game/taskBrief.js` | 52 lines | Rust `task_brief` (row markup, HTML escaping); JS keeps the row building and lone-surrogate values | **Ported** (#3135) |
| `game/MapNavigationSystem.js` | 192 lines | Rust `map_navigation` (A* with JS callbacks, heuristic, step cost, travel time); JS keeps the map data and the non-number coordinate path | **Ported** (#3136) |
| `game/RealisticDialogueSystem.js` | 319 lines | Rust `realistic_dialogue` (thresholds, situation checks, pattern choice, `determineEmotion`, breakup line, random-draw cutoffs); JS keeps the text, string codes, `Number()` coercion and the `Math.random` draws | **Ported** (#3139) |
| `game/MenuThemeSystem.js` | 334 lines | Rust `menu_theme` (requirement check, priority auto-select); JS keeps the theme table, value coercion, DOM, events and localStorage. ScreenThemeManager stays JS (DOM only) | **Ported** (#3148, partial) |
| `utils/` (CommonUtils, ValidationUtils, StateSerializer) | ~1.3k lines | pure helpers → Rust; DOMUtils/Logger stay JS; StateSerializer stays JS (field copying, no rule) | next |
| `helpers/` (Education, Map, NPC, Project, StockMarket) | ~2.6k lines | logic → Rust | planned |
| `data/` and other plain-data files | ~41.6k lines | static tables → Rust `tables::*` (serde, built as plain JS objects at import; strict `tableDiffs` parity). Base #3141. Ported: ranks, relationship stages, ethics (#3142); shop items, AI hardware, offices, staff types (#3143); bosses, screen themes, chart types (#3144); office locations, map zones (#3145); storyline and deep character stories (#3146, #3149); rooms, icon map (#3147); project and library databases (#3150). `DatasetCatalog.js` stays JS (imported manifest + functions). `tasks.js` is unused (owner decision). the 1000-task pool (#3151; wasm +400 KB) | **Ported** (unused files: owner decision) |
| `game/` systems (economy, jobs, crime, education, ...) | ~36.8k lines, 121 files | rules/state → Rust, one system per PR | planned |
| `store/`, `save/` | ~1.2k lines | state + serialization → Rust; IndexedDB I/O stays JS | planned |
| `src/cpp` (old Emscripten core, unused by the game) | ~1k lines + tests | Rust `economy`, `scorer`, `game_state`, `data_generator`, `std_random` (bit-exact mt19937/libstdc++); C++ removed | **Ported** (PR 3) |
| `ui/`, `charts/`, `audio/`, `camera/`, `effects/`, `visual/`, `characters/`, `assets/`, `dev/`, `interaction/`, `performance/`, `main.js` | rendering/DOM | stay JS (platform shell); pure calculations inside them move to Rust where found | — |

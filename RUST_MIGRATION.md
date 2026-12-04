# Rust migration plan

## Current stack

- **Game runtime:** vanilla JavaScript (ES6 modules) under `src/js/`, built with Vite, tested with Vitest (`npm test`).
- **Rendering and UI:** PixiJS for sprites, Chart.js for in-game charts, DOM/CSS for menus.
- **State:** Zustand, with LocalStorage for saves.
- **Unused C++ core:** `src/cpp/` (scorer, economy, task system, data generator, game state) with doctest tests in `test/cpp/`. The README states no JS loads it; it is compiled to WASM only via an optional Emscripten step.

Repo size: about 580 JS files, one very large generated task data file (`src/js/data/comprehensive_datascience_tasks.js`, about 39k lines), and roughly 5,300 PNG assets.

## What converts to Rust, and why

Pure, deterministic game logic is the best fit: it is CPU-light, has no DOM dependency, and is easy to test in isolation. The C++ core already has this shape and tests, so porting it to Rust removes a second, unused toolchain without changing gameplay.

| Component | Source | Status |
|---|---|---|
| Chart scoring (appropriateness, clarity, accuracy, stars) | `src/cpp/scorer.{h,cpp}` | Ported in this branch |
| Rewards, reputation, salary, promotion thresholds | `src/cpp/economy.{h,cpp}` | Ported in this branch |
| Task system and data generator | `src/cpp/task_system.*`, `src/cpp/data_generator.*` | Phase 2 |
| Game state model and save format | `src/cpp/game_state.*`, `src/js/save/SaveManager.js` | Phase 3 |
| Task data validation and build-time tooling (`scripts/`, `tools/`) | Node scripts | Phase 3 (optional) |

## What stays, and why

- **UI, DOM, CSS, dialogue, storyline text:** these are content and presentation. Rust would add cost without benefit.
- **PixiJS and Chart.js rendering:** both are mature browser libraries. Rust/WASM bindings would not beat them.
- **Zustand state and the JS game systems** (`NPCManager`, `WorldMap`, `StockMarket`, and similar): they are tightly coupled to the UI. Port only once a Rust core owns the state.
- **Assets and asset manifests:** unchanged.

## Crate choices (Phase 1)

- `rand` 0.8 with `small_rng` for the scorer's per-instance RNG. Seeded instances are deterministic, matching the C++ `Scorer(seed)` contract.

Planned later: `serde` and `serde_json` (save data and task data), `wasm-bindgen` and `wasm-pack` (browser build of the core), `thiserror` for typed errors, `proptest` for property tests on the economy.

## Phased plan

1. **Phase 1 (this branch):** `rust/` crate `data_science_core` with `scorer` and `economy` modules and 14 unit tests that mirror `test/cpp/scorer_test.cpp` and `test/cpp/economy_test.cpp`. The C++ and JS code is unchanged.
2. **Phase 2:** port `task_system` and `data_generator`. Add golden-value tests generated from the C++ output for fixed inputs.
3. **Phase 3:** port `game_state` and the save format with `serde`. Add a WASM build (`wasm-pack`) and wire the JS `EconomySystem.js` and `TaskSystem.js` to call it behind a feature flag, comparing outputs against the JS implementation before switching over.
4. **Phase 4 (optional):** retire `src/cpp/` and `test/cpp/` once the Rust core covers them.

## Build and test

```bash
cd rust
cargo build
cargo test
cargo fmt --check
cargo clippy --all-targets
```

The existing JS and C++ workflows are unchanged: `npm test` and `npm run test:cpp`.

## Risks

- **RNG parity:** the C++ scorer uses `std::mt19937` with `uniform_int_distribution`. Rust's `SmallRng` produces a different sequence, so seeded replays will not match the C++ build. Tests check ranges and statistical properties, not exact values. Golden tests can be added in Phase 2 if replay compatibility matters.
- **Duplicate logic:** `src/js/game/EconomySystem.js` implements similar rules in JavaScript. This branch did not verify that the JS constants match the C++ and Rust tables. Check parity before the WASM switch-over in Phase 3.
- **Float rounding:** reward calculation uses `f64` and truncates toward zero, matching `static_cast<int>` in C++. JS `Math.floor` or `Math.trunc` would differ for negative inputs.
- **Stale C++ tests:** the C++ test suite is not run in CI from this branch. Its status is unknown.

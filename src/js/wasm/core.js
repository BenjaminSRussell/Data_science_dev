/**
 * Loads the Rust game core (crates/ds-core, built by `npm run build:rust`)
 * once, before any module that uses it runs. Modules import the functions
 * from here; in unit tests test/setup/wasm.js has already instantiated it,
 * so init() is a no-op there.
 */
import init, * as core from '../../wasm/pkg/ds_core.js';

await init();

// Lets the browser smoke test (test/e2e) check the core loaded in a real page
globalThis.__DS_CORE__ = core;

export const {
    coreVersion,
    isCurrencyColumn, proportionalSplit, boundedPartition,
    bankConstants, bankDeposit, bankWithdraw, bankTakeLoan, bankRepayLoan,
    bankProcessWeeklyInterest, bankMaxLoan, bankAvailableCredit, bankAdjustCreditScore,
    // The old Emscripten core's API (src/cpp, ported to Rust)
    GameState, DataGenerator, Scorer, Economy, TaskSystem, getVersion, initializeWASM
} = core;

import { tableRanks } from '../wasm/core.js';

/**
 * Career Ranks - Progression ladder for the game
 *
 * Every chart type is available from the start (GameState.isChartTypeUnlocked).
 * Perk strings here are only the ones EconomySystem.hasRankPerk applies (#2012).
 */

// Table data lives in Rust: crates/ds-core/src/tables/ranks.rs
export const RANKS = tableRanks();

/**
 * Boss Characters - Different personalities that give tasks
 * The tables live in Rust (crates/ds-core/src/tables/bosses.rs).
 */
import { tableBossMoods, tableBosses } from '../wasm/core.js';

// Boss moods use the same six states as the old character mood system (#2227)
export const BOSS_MOODS = tableBossMoods();

export const BOSSES = tableBosses();

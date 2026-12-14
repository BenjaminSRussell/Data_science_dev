/**
 * Task Templates - Different visualization challenges
 * Wide variety of business scenarios for endless gameplay variety
 */

// The table lives in Rust (crates/ds-core/src/tables/tasks.rs): 66 task templates,
// difficulty 1 (entry level) to 4, each with the same nine keys. Not frozen, as before.
import { tableTasks } from '../wasm/core.js';

export const TASKS = tableTasks();

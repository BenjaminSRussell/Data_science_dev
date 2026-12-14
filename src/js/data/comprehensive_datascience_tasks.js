/**
 * Comprehensive Data Science Task Database
 * 1000 highly specific real-world tasks with detailed scenarios
 * Each task includes specific numbers, tools, and deliverables
 */

// The table lives in Rust (crates/ds-core/src/tables/comprehensive_tasks.rs): 1000 tasks,
// each with the same fifteen keys in the same order. Not frozen, as before.
import { tableComprehensiveDataScienceTasks } from '../wasm/core.js';

export const COMPREHENSIVE_DATA_SCIENCE_TASKS = tableComprehensiveDataScienceTasks();

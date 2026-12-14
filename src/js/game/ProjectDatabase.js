import { tableProjectTypes, tableContracts } from '../wasm/core.js';

/**
 * ProjectDatabase.js
 * Definitions for all multi-stage contracts and projects.
 */

// Table data lives in Rust: crates/ds-core/src/tables/project_database.rs
// (the balance notes for each contract are kept there, next to the numbers).
export const PROJECT_TYPES = tableProjectTypes();

// Each stage's `type` is the same string as the matching PROJECT_TYPES value.
export const CONTRACTS = tableContracts();

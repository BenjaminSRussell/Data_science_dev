import { tableLibraryContent, tableLibraryCategories } from '../wasm/core.js';

/**
 * LibraryDatabase.js
 * Contains real-world technical libraries and frameworks the player can learn.
 * gameEffect is the player-facing copy. The numbers are applied by
 * LibraryEffects.js once the library is in unlockedLibraries (#2418).
 */

// Table data lives in Rust: crates/ds-core/src/tables/library_database.rs
export const LIBRARY_CONTENT = tableLibraryContent();

// Plain labels: the leading space was left over from stripped icons (#1641)
// Same label as the Library tab (#1642)
export const CATEGORIES = tableLibraryCategories();

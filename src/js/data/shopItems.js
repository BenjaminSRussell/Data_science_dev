/**
 * Shop Items - Purchasable upgrades and unlocks
 *
 * The table lives in Rust (crates/ds-core/src/tables/shop_items.rs) and is built
 * here once, as a plain array, at import.
 */
import { tableShopItems } from '../wasm/core.js';

// Note: Chart types are now free and unlocked by default. Strategy shifts to choosing the right chart for the task.
// Sections, in order: tools, perks, software.
export const SHOP_ITEMS = tableShopItems();

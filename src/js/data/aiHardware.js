/**
 * AI Hardware - GPU accelerators and processing upgrades for the AI companion
 * Parallel to HARDWARE_PARTS in HardwareSystems.js
 */
import { tableAiHardware } from '../wasm/core.js';

// The table lives in Rust (crates/ds-core/src/tables/ai_hardware.rs) and is built
// here once, as a plain object, at import. The helper functions below stay in JS.
export const AI_HARDWARE = tableAiHardware();

/**
 * Helper function to get all AI hardware items
 */
export function getAllAIHardware() {
    return Object.values(AI_HARDWARE).flat();
}

/**
 * Helper function to find AI hardware by ID
 */
export function findAIHardwareById(id) {
    return getAllAIHardware().find(item => item.id === id);
}

import { tableIconMap } from '../wasm/core.js';

/**
 * IconMapper - Converts emoji icons to text-based icons
 * Provides consistent icon system across the game
 *
 * Keys use Unicode escapes so emoji survives tooling that strips literals.
 */

// Table data lives in Rust: crates/ds-core/src/tables/icon_map.rs (same keys, order and
// labels as the old literal, including its Unicode-escaped emoji keys). It is a plain
// object, so the ICON_MAP[emoji] lookup below behaves exactly as before.
export const ICON_MAP = tableIconMap();

const TEXT_LABELS = new Set(Object.values(ICON_MAP));

/**
 * Get text icon for emoji (or pass through known text labels).
 */
export function getTextIcon(emoji) {
    if (emoji == null || emoji === '') {
        return 'NPC';
    }
    if (ICON_MAP[emoji]) {
        return ICON_MAP[emoji];
    }
    // Already a mapped label (NPCs may store text after emoji strip)
    if (TEXT_LABELS.has(emoji)) {
        return emoji;
    }
    return 'NPC';
}

/**
 * Get icon class for styling
 */
export function getIconClass(emoji) {
    const text = getTextIcon(emoji);
    return `icon-${text.toLowerCase()}`;
}

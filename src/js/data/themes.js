/**
 * themes.js
 * Central theme definitions for all game screens
 * The table lives in Rust (crates/ds-core/src/tables/themes.rs), including the
 * screen-jail colour note (#1732).
 */
import { tableScreenThemes } from '../wasm/core.js';

export const SCREEN_THEMES = tableScreenThemes();

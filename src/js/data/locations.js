/**
 * Office Locations - Different work environments that change as you progress
 *
 * The tables are built in Rust (crates/ds-core/src/tables/locations.rs) and
 * arrive here as plain JS arrays and objects, identical to the old literals.
 * Only the visitable shops (coffee_shop, donut_shop, bagel_shop, flower_store,
 * real_estate) carry `hidden: true`; they are not selectable in the Office
 * Upgrade menu.
 */
import {
    tableOfficeLocations,
    tableTimeOfDay,
    tableWeatherEffects,
    tableDeskItems,
    tableOfficeEvents
} from '../wasm/core.js';

export const OFFICE_LOCATIONS = tableOfficeLocations();

/**
 * Time of Day Settings - Visual changes based on in-game time
 * (evening ends at 20; 21:00 is the night slot, like TimeManager's phases, #924)
 */
export const TIME_OF_DAY = tableTimeOfDay();

/**
 * Weather Effects - Subtle visual variety
 */
export const WEATHER_EFFECTS = tableWeatherEffects();

/**
 * Desk Items - Collectible decorations that appear on your desk
 */
export const DESK_ITEMS = tableDeskItems();

/**
 * Office Events - Random events that add variety
 */
export const OFFICE_EVENTS = tableOfficeEvents();

/**
 * LibraryEffects.js
 * Mechanical bonuses for libraries the player has learned (#2418).
 * GameState.unlockedLibraries is the source of truth; nothing here is saved
 * separately, so loading a save cannot stack a bonus twice.
 *
 * The bonus rules run in Rust (libraryEffects). This file reads the game state
 * (owned libraries, the AI companion's creativity getter) and passes plain values.
 */

import { libraryEffects } from '../wasm/core.js';

export const LIBRARY_IDS = {
    SOUP: 'lib_soup',
    SELENIUM: 'lib_selenium',
    PANDAS: 'lib_pandas',
    REGEX: 'lib_regex',
    SKLEARN: 'lib_sklearn',
    TENSORFLOW: 'lib_tensorflow',
    PYTORCH: 'lib_pytorch'
};

/** BeautifulSoup: scraping speed on static sites */
export const STATIC_SCRAPE_SPEED = 1.1;
/** Pandas: data-cleaning work multiplier */
export const CLEANING_EFFICIENCY = 1.2;
/** Chance a cleaning tick hits a bug before RegEx */
export const CLEANING_BUG_CHANCE = 0.2;
/** RegEx: that chance is cut in half. A bug wastes half the tick. */
export const CLEANING_BUG_FACTOR = 0.5;
export const CLEANING_BUG_WASTE = 0.5;
/** TensorFlow: AI training XP multiplier */
export const TRAINING_EFFECTIVENESS = 1.5;
/** PyTorch: added to the companion's creativity stat */
export const CREATIVITY_BONUS = 2;

export function hasLibrary(gameState, id) {
    const list = gameState?.unlockedLibraries;
    return Array.isArray(list) && list.includes(id);
}

/**
 * Owned libraries as strings. Non-string entries never match a library id,
 * so they are dropped before the Rust rule sees the list.
 */
function ownedLibraries(gameState) {
    const list = gameState?.unlockedLibraries;
    return Array.isArray(list) ? list.filter(id => typeof id === 'string') : [];
}

/** One Rust call for the rules that depend on the owned libraries */
function effectsFor(gameState, { stage = null, creativityBase = NaN, required = [] } = {}) {
    return libraryEffects({
        owned: ownedLibraries(gameState),
        isStaticScrape: isStaticScrapeStage(stage),
        isCleaning: isCleaningStage(stage),
        creativityBase,
        required: required.map(String)
    });
}

/** Contract or category with no requiresLibrary is open to everyone. */
export function libraryRequirementMet(gameState, record) {
    const req = record?.requiresLibrary;
    if (!req) return true;
    const ids = Array.isArray(req) ? req : [req];
    // Non-string requirements compare with the original strict includes(), which
    // Rust's string list cannot express. Keep that exact in JS.
    if (!ids.every(id => typeof id === 'string')) {
        return ids.every(id => hasLibrary(gameState, id));
    }
    return effectsFor(gameState, { required: ids }).requirementMet;
}

/** Static HTML. Dynamic (JS-rendered) pages are not BeautifulSoup's bonus. */
export function isStaticScrapeStage(stage) {
    return stage?.type === 'scraping' && stage.site !== 'dynamic';
}

export function isCleaningStage(stage) {
    return stage?.type === 'cleaning';
}

/** Game-dev / creative work is what AI creativity speeds up. */
export function isCreativeStage(stage) {
    return stage?.type === 'game_dev' || stage?.creative === true;
}

/**
 * Work multiplier for the current project stage. 1 when the player has
 * not learned the library, so unaugmented work stays exact.
 */
export function stageWorkMultiplier(gameState, stage) {
    return effectsFor(gameState, { stage }).stageWorkMultiplier;
}

/** 20% normally, 10% once RegEx is learned. */
export function cleaningBugChance(gameState) {
    return effectsFor(gameState).cleaningBugChance;
}

export function trainingXpMultiplier(gameState) {
    return effectsFor(gameState).trainingXpMultiplier;
}

export function creativityBonus(gameState) {
    return effectsFor(gameState).creativityBonus;
}

/**
 * Companion creativity including PyTorch. Prefers AISystem's own getter so
 * the bonus is not added twice.
 */
export function effectiveCreativity(gameState) {
    const ai = gameState?.aiSystem;
    if (typeof ai?.getEffectiveCreativity === 'function') {
        return ai.getEffectiveCreativity();
    }
    return effectsFor(gameState, { creativityBase: Number(ai?.creativity) }).effectiveCreativity;
}

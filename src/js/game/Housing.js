/**
 * Homes the player can buy at Property Investments.
 * gameState.housingLevel is what LocationBackgroundSystem paints at home (#2009).
 * The rules (ladder, buying, weekly rent) run in Rust
 * (crates/ds-core/src/housing.rs); this module keeps the labels and writes
 * the results into the game state.
 */
import {
    housingLadder, housingLevelIndex, housingTierIndex, housingNextIndex, housingBuyNext, housingCollectRent
} from '../wasm/core.js';

export const HOUSING_LADDER = housingLadder();

/** Levels are ids; anything that isn't a string matches no tier */
const levelId = level => (typeof level === 'string' ? level : undefined);

export function isHousingLevel(level) {
    return housingLevelIndex(levelId(level)) !== -1;
}

export function housingTier(level) {
    return HOUSING_LADDER[housingTierIndex(levelId(level))];
}

export function nextHousingTier(level) {
    const index = housingNextIndex(levelId(level));
    return index === -1 ? null : HOUSING_LADDER[index];
}

/**
 * Button label for a real-estate activity, or null if it isn't one.
 */
export function housingActivityLabel(activity, housingLevel) {
    if (activity === 'browse_properties') return 'Browse Properties';
    if (activity === 'collect_rent') {
        const rent = housingTier(housingLevel).weeklyRent;
        return rent > 0 ? `Collect Rent ($${rent.toLocaleString()}/wk)` : 'Collect Rent';
    }
    if (activity === 'buy_property') {
        const next = nextHousingTier(housingLevel);
        return next ? `Buy ${next.name} ($${next.price.toLocaleString()})` : 'Home Maxed';
    }
    return null;
}

export function housingListings(level) {
    const current = housingTier(level).id;
    return HOUSING_LADDER.map(tier => {
        if (tier.id === current) return `${tier.name}: your home`;
        if (tier.price <= 0) return `${tier.name}: starter`;
        const rent = tier.weeklyRent ? `, rent $${tier.weeklyRent.toLocaleString()}/wk` : '';
        return `${tier.name}: $${tier.price.toLocaleString()}${rent}`;
    }).join('\n');
}

/**
 * Buy the next home. Writes housingLevel and renames the home location.
 */
export function buyNextHome(gameState) {
    if (!gameState) return { success: false, message: 'Real estate office is closed.' };
    const r = housingBuyNext(levelId(gameState.housingLevel), Number(gameState.money), Number(gameState.totalSpent));
    if (r.error === 'maxed') return { success: false, message: 'You already live in a mansion.' };

    const next = HOUSING_LADDER[r.index];
    if (r.error === 'funds') {
        return { success: false, message: `Not enough money! A ${next.name} costs $${next.price.toLocaleString()}.` };
    }

    gameState.money = r.money;
    gameState.totalSpent = r.totalSpent;
    gameState.housingLevel = next.id;
    gameState.worldMap?.updateLocation?.('home', {
        name: next.name,
        description: `Your ${next.name}.`
    });

    return {
        success: true,
        level: next.id,
        cost: next.price,
        message: `You bought a ${next.name}. Your home screen will show the new place.`
    };
}

/**
 * Once per in-game week, an owned home pays rent. Apartment pays nothing.
 */
export function collectHousingRent(gameState) {
    if (!gameState) return { success: false, message: 'Real estate office is closed.' };
    const last = gameState.lastHousingRentWeek;
    const r = housingCollectRent(
        levelId(gameState.housingLevel),
        Number(gameState.timeManager?.totalDays),
        // === only ever matches a number
        typeof last === 'number' ? last : undefined,
        Number(gameState.money), Number(gameState.totalEarned), Number(gameState.weeklyIncome)
    );
    if (r.error === 'no_rent') {
        return { success: false, message: "This place doesn't pay rent. Buy a bigger home first." };
    }
    if (r.error === 'collected') {
        return { success: false, message: 'Rent was already collected this week.' };
    }

    const tier = HOUSING_LADDER[r.index];
    gameState.lastHousingRentWeek = r.week;
    gameState.money = r.money;
    gameState.totalEarned = r.totalEarned;
    gameState.weeklyIncome = r.weeklyIncome;
    return {
        success: true,
        amount: tier.weeklyRent,
        message: `Collected $${tier.weeklyRent.toLocaleString()} in rent from your ${tier.name}.`
    };
}

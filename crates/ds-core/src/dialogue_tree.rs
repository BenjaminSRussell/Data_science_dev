//! Dialogue tree rules (src/js/game/dialogue/DialogueTreeSystem.js). The relationship tier
//! that picks personality greetings, the level a tree is cached under, and how many old trees
//! the bounded cache drops. JS keeps the trees, response library, texts and graph repair.

use crate::js_math;

/// Relationship levels for the warm (tier 1) and close (tier 2) greetings.
pub const TIER_LEVELS: [f64; 2] = [30.0, 60.0];
/// Trees kept in the cache.
pub const MAX_CACHE: usize = 100;

/// The relationship tier: 0, 1 from 30, 2 from 60. JS passes `Number(level)`; NaN counts as 0.
pub fn tier(level: f64) -> u32 {
    let value = js_math::or_zero(level);
    if value >= TIER_LEVELS[1] {
        2
    } else if value >= TIER_LEVELS[0] {
        1
    } else {
        0
    }
}

/// The whole level a tree is cached and built under. JS passes `Number(level)`.
pub fn cache_level(level: f64) -> f64 {
    js_math::round(js_math::or_zero(level))
}

/// How many of the oldest trees to drop so at most `max` (MAX_CACHE by default) remain.
pub fn cache_overflow(size: usize, max: usize) -> usize {
    size.saturating_sub(max)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tiers_and_cache() {
        assert_eq!(tier(29.9), 0);
        assert_eq!(tier(30.0), 1);
        assert_eq!(tier(60.0), 2);
        assert_eq!(tier(f64::NAN), 0);
        assert_eq!(cache_level(2.5), 3.0);
        assert_eq!(cache_level(-2.5), -2.0);
        assert_eq!(cache_level(f64::NAN), 0.0);
        assert_eq!(cache_overflow(101, MAX_CACHE), 1);
        assert_eq!(cache_overflow(5, MAX_CACHE), 0);
    }
}

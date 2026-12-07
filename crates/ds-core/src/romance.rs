//! Romance rules (src/js/game/RomanceSystem.js): the relationship score clamp
//! and the divorce cost. JS keeps the state, the sum that feeds the clamp
//! (so string amounts still concatenate as before) and the money writes.

use crate::js_math;

/// Highest relationship score a partner can reach
pub const MAX_SCORE: f64 = 500.0;
/// Share of cash a divorce takes (#2053)
pub const DIVORCE_ASSET_SHARE: f64 = 0.25;

/// Relationship score clamped to 0..=MAX_SCORE. NaN stays NaN, as Math.min/max do.
pub fn clamp_score(value: f64) -> f64 {
    js_math::max(0.0, js_math::min(MAX_SCORE, value))
}

/// Cash a divorce costs: a quarter of the money, floored, and never negative.
pub fn divorce_cost(money: f64) -> f64 {
    js_math::max(0.0, (money * DIVORCE_ASSET_SHARE).floor())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn score_clamps_to_zero_and_max() {
        assert_eq!(clamp_score(250.0), 250.0);
        assert_eq!(clamp_score(-10.0), 0.0);
        assert_eq!(clamp_score(900.0), MAX_SCORE);
    }

    #[test]
    fn divorce_cost_is_quarter_floored_and_not_negative() {
        assert_eq!(divorce_cost(1001.0), 250.0);
        assert_eq!(divorce_cost(-400.0), 0.0);
        assert_eq!(divorce_cost(0.0), 0.0);
    }
}

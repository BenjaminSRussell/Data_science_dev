//! Task difficulty by rank and the potential reward of a task
//! (src/js/game/TaskSystem.js getDifficultyForRank and createTaskFromTemplate).
//! The rank index is clamped to 0..6 and spread across the 1.0-9.7 task scale,
//! rounded to two decimals. The potential reward is 100 times the rank's salary
//! multiplier plus 20 per difficulty point, rounded as Math.round does. JS keeps
//! the rank and template reads and the number coercions.

use crate::js_math;

pub const MAX_RANK_INDEX: f64 = 6.0;
pub const DIFFICULTY_PER_RANK: f64 = 1.45;

/// Task difficulty for a rank index. A missing or non-numeric index counts as 0.
pub fn difficulty_for_rank(rank_index: f64) -> f64 {
    let r = js_math::min(MAX_RANK_INDEX, js_math::max(0.0, js_math::or_zero(rank_index)));
    js_math::round((1.0 + r * DIFFICULTY_PER_RANK) * 100.0) / 100.0
}

/// Potential reward for a task at a rank's salary multiplier and difficulty.
pub fn potential_reward(salary_multiplier: f64, difficulty: f64) -> f64 {
    js_math::round(100.0 * salary_multiplier + difficulty * 20.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn difficulty_spreads_the_ranks_across_the_scale() {
        assert_eq!(difficulty_for_rank(0.0), 1.0);
        assert_eq!(difficulty_for_rank(6.0), 9.7);
        assert_eq!(difficulty_for_rank(9.0), 9.7);
        assert_eq!(difficulty_for_rank(-3.0), 1.0);
        assert_eq!(difficulty_for_rank(f64::NAN), 1.0);
    }

    #[test]
    fn potential_reward_adds_difficulty_and_rounds() {
        assert_eq!(potential_reward(1.0, 5.0), 200.0);
        assert_eq!(potential_reward(1.5, 2.0), 190.0);
    }
}

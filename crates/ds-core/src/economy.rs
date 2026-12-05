//! Currency and reward calculations. Port of the old C++ core's
//! `economy.cpp` / `task_system.cpp` (src/cpp, removed).

/// Highest rank index (shared with `GameState`).
pub const MAX_RANK: i32 = 6;
const RANK_THRESHOLDS: [i32; 7] = [0, 100, 300, 600, 1200, 2500, 5000];
const SALARY_MULTIPLIERS: [f64; 7] = [1.0, 1.5, 2.0, 3.0, 5.0, 8.0, 15.0];

/// Clamp a star rating into the valid 1-5 range.
pub fn clamp_stars(stars: i32) -> i32 {
    stars.clamp(1, 5)
}

/// Money reward. `base_reward` must be the rank-independent base (see
/// [`base_reward`]); rank scaling is applied here, once, via
/// `salary_multiplier` (#151). Stars outside 1-5 are clamped (#890).
pub fn calculate_reward(base_reward: i32, stars: i32, salary_multiplier: f64) -> i32 {
    // A 0-star / failed submission pays like 1 star (#890)
    const STAR_MULTIPLIERS: [f64; 5] = [0.2, 0.4, 0.7, 1.0, 1.3];
    let multiplier = STAR_MULTIPLIERS[(clamp_stars(stars) - 1) as usize];
    let reward = (f64::from(base_reward) * multiplier * salary_multiplier) as i32;
    reward.max(10) // Minimum reward of 10
}

/// Reputation gain (stars clamped to 1-5).
pub fn calculate_reputation(stars: i32) -> i32 {
    const REP_REWARDS: [i32; 5] = [2, 5, 10, 18, 30];
    REP_REWARDS[(clamp_stars(stars) - 1) as usize]
}

/// The single per-rank pay table (#891). Out-of-range ranks get 1.0.
pub fn salary_multiplier(rank_index: i32) -> f64 {
    if (0..=MAX_RANK).contains(&rank_index) {
        SALARY_MULTIPLIERS[rank_index as usize]
    } else {
        1.0
    }
}

/// Reputation needed for a rank; out-of-range ranks are unreachable.
pub fn required_reputation(rank_index: i32) -> i32 {
    if (0..=MAX_RANK).contains(&rank_index) {
        RANK_THRESHOLDS[rank_index as usize]
    } else {
        999_999
    }
}

pub fn can_promote(reputation: i32, current_rank: i32) -> bool {
    current_rank < MAX_RANK && reputation >= required_reputation(current_rank.wrapping_add(1))
}

/// Task difficulty tier for a rank.
pub fn difficulty_for_rank(rank_index: i32) -> i32 {
    match rank_index {
        i32::MIN..=1 => 1, // Entry level
        2..=3 => 2,        // Mid level
        4..=5 => 3,        // Senior level
        _ => 4,            // Expert level
    }
}

/// Rank-independent base reward for a task (#151).
pub fn base_reward(difficulty: i32) -> i32 {
    100i32.wrapping_add(difficulty.wrapping_mul(20))
}

/// What a task pays at par (4 stars) for this rank, for display (#151, #891).
pub fn potential_reward(rank_index: i32, difficulty: i32) -> i32 {
    calculate_reward(base_reward(difficulty), 4, salary_multiplier(rank_index))
}

/// Time limit in seconds.
pub fn time_limit_for_difficulty(difficulty: i32) -> i32 {
    match difficulty {
        2 => 240,
        3 => 200,
        4 => 150,
        _ => 300,
    }
}

#[cfg(test)]
mod tests {
    //! Ported from test/cpp/economy_test.cpp and task_system_test.cpp.
    use super::*;

    #[test]
    fn reward_star_multipliers_and_floor() {
        assert_eq!(calculate_reward(100, 1, 1.0), 20);
        assert_eq!(calculate_reward(100, 2, 1.0), 40);
        assert_eq!(calculate_reward(1000, 3, 1.0), 700);
        assert_eq!(calculate_reward(100, 4, 1.0), 100);
        assert_eq!(calculate_reward(100, 5, 1.0), 130);
        assert_eq!(calculate_reward(1000, 5, 2.0), 2600);
        assert_eq!(calculate_reward(1, 1, 1.0), 10);
        assert_eq!(calculate_reward(-100, 1, 1.0), 10);
    }

    #[test]
    fn reward_clamps_out_of_range_stars_890() {
        assert_eq!(calculate_reward(1000, 0, 1.0), calculate_reward(1000, 1, 1.0));
        assert_eq!(calculate_reward(1000, -3, 1.0), 200);
        assert_eq!(calculate_reward(1000, 6, 1.0), calculate_reward(1000, 5, 1.0));
        for stars in -2..=7 {
            assert!(calculate_reward(1000, stars, 1.0) <= calculate_reward(1000, 5, 1.0));
        }
    }

    #[test]
    fn reputation() {
        let expected = [2, 5, 10, 18, 30];
        for s in 1..=5 {
            assert_eq!(calculate_reputation(s), expected[(s - 1) as usize]);
        }
        assert_eq!(calculate_reputation(0), 2);
        assert_eq!(calculate_reputation(-1), 2);
        assert_eq!(calculate_reputation(6), 30);
    }

    #[test]
    fn salary_table_is_the_single_source_891() {
        let table = [1.0, 1.5, 2.0, 3.0, 5.0, 8.0, 15.0];
        for r in 0..=MAX_RANK {
            assert_eq!(salary_multiplier(r), table[r as usize]);
        }
        assert_eq!(salary_multiplier(-1), 1.0);
        assert_eq!(salary_multiplier(7), 1.0);
    }

    #[test]
    fn required_reputation_and_can_promote() {
        let thresholds = [0, 100, 300, 600, 1200, 2500, 5000];
        for r in 0..=6 {
            assert_eq!(required_reputation(r), thresholds[r as usize]);
        }
        assert_eq!(required_reputation(-1), 999_999);
        assert_eq!(required_reputation(7), 999_999);
        assert!(!can_promote(1_000_000, 6));
        assert!(!can_promote(4999, 5));
        assert!(can_promote(5000, 5));
        assert!(!can_promote(99, 0));
        assert!(can_promote(100, 0));
        assert!(can_promote(0, -1));
    }

    #[test]
    fn clamp_stars_range() {
        assert_eq!(clamp_stars(-5), 1);
        assert_eq!(clamp_stars(0), 1);
        assert_eq!(clamp_stars(3), 3);
        assert_eq!(clamp_stars(9), 5);
    }

    #[test]
    fn difficulty_tiers() {
        for r in [-1, 0, 1] {
            assert_eq!(difficulty_for_rank(r), 1);
        }
        for r in [2, 3] {
            assert_eq!(difficulty_for_rank(r), 2);
        }
        for r in [4, 5] {
            assert_eq!(difficulty_for_rank(r), 3);
        }
        for r in [6, 7, 100] {
            assert_eq!(difficulty_for_rank(r), 4);
        }
    }

    #[test]
    fn time_limits() {
        assert_eq!(time_limit_for_difficulty(1), 300);
        assert_eq!(time_limit_for_difficulty(2), 240);
        assert_eq!(time_limit_for_difficulty(3), 200);
        assert_eq!(time_limit_for_difficulty(4), 150);
        for d in [0, 5, -1] {
            assert_eq!(time_limit_for_difficulty(d), 300);
        }
    }

    #[test]
    fn base_reward_is_rank_independent() {
        assert_eq!(base_reward(1), 120);
        assert_eq!(base_reward(4), 180);
        assert_eq!(base_reward(0), 100);
    }

    #[test]
    fn potential_reward_applies_rank_once_151_891() {
        let table = [1.0, 1.5, 2.0, 3.0, 5.0, 8.0, 15.0];
        for r in 0..=6 {
            for d in 1..=4 {
                let expected = (f64::from(100 + d * 20) * table[r as usize]) as i32;
                assert_eq!(potential_reward(r, d), expected);
                assert_eq!(
                    potential_reward(r, d),
                    calculate_reward(base_reward(d), 4, salary_multiplier(r))
                );
            }
        }
        assert_eq!(potential_reward(0, 1), 120);
        assert_eq!(potential_reward(6, 4), 2700);
        assert_eq!(potential_reward(-1, 2), 140);
        assert_eq!(potential_reward(7, 2), 140);
    }

    #[test]
    fn composing_applies_rank_multiplier_once_151() {
        assert_eq!(calculate_reward(base_reward(4), 5, salary_multiplier(6)), 3510);
    }
}

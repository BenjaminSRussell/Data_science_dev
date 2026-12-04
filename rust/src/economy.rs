//! Currency and reward calculations. Mirrors `src/cpp/economy.{h,cpp}`.

/// Highest rank index (Chief Data Officer).
pub const MAX_RANK: usize = 6;

/// Reputation required to reach each rank index.
const RANK_THRESHOLDS: [i32; MAX_RANK + 1] = [0, 100, 300, 600, 1200, 2500, 5000];

/// Per-rank salary multipliers. Single source of truth for pay.
const SALARY_MULTIPLIERS: [f64; MAX_RANK + 1] = [1.0, 1.5, 2.0, 3.0, 5.0, 8.0, 15.0];

/// Reward multiplier per star rating (1-5 stars).
const STAR_REWARD_MULTIPLIERS: [f64; 5] = [0.2, 0.4, 0.7, 1.0, 1.3];

/// Reputation gained per star rating (1-5 stars).
const STAR_REPUTATION: [i32; 5] = [2, 5, 10, 18, 30];

/// Minimum money reward for any task.
const MIN_REWARD: i32 = 10;

/// Returned for ranks that do not exist.
const UNREACHABLE_REPUTATION: i32 = 999_999;

#[derive(Debug, Clone, Copy, Default)]
pub struct Economy;

impl Economy {
    pub fn new() -> Self {
        Economy
    }

    /// Clamp a star rating into the valid 1-5 range.
    pub fn clamp_stars(stars: i32) -> i32 {
        stars.clamp(1, 5)
    }

    /// Money reward. `base_reward` is the rank-independent base; rank scaling is
    /// applied here via `salary_multiplier`. Out-of-range stars are clamped, so a
    /// 0-star / failed submission pays like 1 star. Result is floored at 10.
    pub fn calculate_reward(&self, base_reward: i32, stars: i32, salary_multiplier: f64) -> i32 {
        let multiplier = STAR_REWARD_MULTIPLIERS[(Self::clamp_stars(stars) - 1) as usize];
        // `as` truncates toward zero, matching the C++ static_cast<int>.
        let reward = (f64::from(base_reward) * multiplier * salary_multiplier) as i32;
        reward.max(MIN_REWARD)
    }

    /// Reputation gain for a star rating (clamped to 1-5).
    pub fn calculate_reputation(&self, stars: i32) -> i32 {
        STAR_REPUTATION[(Self::clamp_stars(stars) - 1) as usize]
    }

    /// Salary multiplier for a rank. Out-of-range ranks get 1.0.
    pub fn salary_multiplier_for(rank_index: i32) -> f64 {
        usize::try_from(rank_index)
            .ok()
            .and_then(|i| SALARY_MULTIPLIERS.get(i).copied())
            .unwrap_or(1.0)
    }

    /// Instance-style accessor, kept for parity with the C++ API.
    pub fn salary_multiplier(&self, rank_index: i32) -> f64 {
        Self::salary_multiplier_for(rank_index)
    }

    /// Reputation required to hold `rank_index`. Unknown ranks are unreachable.
    pub fn required_reputation(&self, rank_index: i32) -> i32 {
        usize::try_from(rank_index)
            .ok()
            .and_then(|i| RANK_THRESHOLDS.get(i).copied())
            .unwrap_or(UNREACHABLE_REPUTATION)
    }

    /// True if `reputation` is enough to promote from `current_rank`.
    /// Already at the top rank: never.
    pub fn can_promote(&self, reputation: i32, current_rank: i32) -> bool {
        if current_rank >= MAX_RANK as i32 {
            return false;
        }
        reputation >= self.required_reputation(current_rank + 1)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const EPS: f64 = 1e-9;

    #[test]
    fn reward_star_multipliers_and_floor() {
        let e = Economy::new();
        assert_eq!(e.calculate_reward(100, 1, 1.0), 20);
        assert_eq!(e.calculate_reward(100, 2, 1.0), 40);
        assert_eq!(e.calculate_reward(1000, 3, 1.0), 700);
        assert_eq!(e.calculate_reward(100, 4, 1.0), 100);
        assert_eq!(e.calculate_reward(100, 5, 1.0), 130);
        assert_eq!(e.calculate_reward(1000, 5, 2.0), 2600);
        // floor of 10
        assert_eq!(e.calculate_reward(1, 1, 1.0), 10);
        assert_eq!(e.calculate_reward(-100, 1, 1.0), 10);
    }

    #[test]
    fn reward_clamps_out_of_range_stars() {
        let e = Economy::new();
        assert_eq!(
            e.calculate_reward(1000, 0, 1.0),
            e.calculate_reward(1000, 1, 1.0)
        );
        assert_eq!(e.calculate_reward(1000, -3, 1.0), 200);
        assert_eq!(
            e.calculate_reward(1000, 6, 1.0),
            e.calculate_reward(1000, 5, 1.0)
        );
        let max = e.calculate_reward(1000, 5, 1.0);
        for stars in -2..=7 {
            assert!(e.calculate_reward(1000, stars, 1.0) <= max);
        }
    }

    #[test]
    fn reputation_table_and_clamp() {
        let e = Economy::new();
        let expected = [2, 5, 10, 18, 30];
        for s in 1..=5 {
            assert_eq!(e.calculate_reputation(s), expected[(s - 1) as usize]);
        }
        assert_eq!(e.calculate_reputation(0), 2);
        assert_eq!(e.calculate_reputation(-1), 2);
        assert_eq!(e.calculate_reputation(6), 30);
    }

    #[test]
    fn salary_table_is_single_source() {
        let e = Economy::new();
        let table = [1.0, 1.5, 2.0, 3.0, 5.0, 8.0, 15.0];
        for (r, expected) in table.iter().enumerate() {
            assert!((e.salary_multiplier(r as i32) - expected).abs() < EPS);
            assert!((Economy::salary_multiplier_for(r as i32) - expected).abs() < EPS);
        }
        assert!((e.salary_multiplier(-1) - 1.0).abs() < EPS);
        assert!((e.salary_multiplier(7) - 1.0).abs() < EPS);
    }

    #[test]
    fn required_reputation_and_can_promote() {
        let e = Economy::new();
        let thresholds = [0, 100, 300, 600, 1200, 2500, 5000];
        for (r, t) in thresholds.iter().enumerate() {
            assert_eq!(e.required_reputation(r as i32), *t);
        }
        assert_eq!(e.required_reputation(-1), 999_999);
        assert_eq!(e.required_reputation(7), 999_999);

        assert!(!e.can_promote(1_000_000, 6));
        assert!(!e.can_promote(4999, 5));
        assert!(e.can_promote(5000, 5));
        assert!(!e.can_promote(99, 0));
        assert!(e.can_promote(100, 0));
        // currentRank -1 is unguarded: needs required_reputation(0) == 0
        assert!(e.can_promote(0, -1));
    }

    #[test]
    fn clamp_stars_bounds() {
        assert_eq!(Economy::clamp_stars(-5), 1);
        assert_eq!(Economy::clamp_stars(0), 1);
        assert_eq!(Economy::clamp_stars(3), 3);
        assert_eq!(Economy::clamp_stars(9), 5);
    }
}

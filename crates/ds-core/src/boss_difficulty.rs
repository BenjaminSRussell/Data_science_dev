//! Demanding boss task difficulty and deadline (src/js/game/work/DemandingBossSystem.js
//! calculateDifficulty and calculateDeadline). Difficulty rises with the demand
//! level and caps at 100. The deadline shrinks with demand and with the gameplay
//! task frequency and competition, and never drops below one day. JS keeps the
//! gameplay-setting reads and the reward (difficulty * 10).

use crate::js_math;

/// Task difficulty for a demand level: 30 plus half the demand, capped at 100.
pub fn difficulty(demand_level: f64) -> f64 {
    js_math::min(100.0, 30.0 + demand_level * 0.5)
}

/// Deadline in days. Task frequency 3 and competition 50 are the neutral
/// defaults and add nothing; the result is at least 1 day.
pub fn deadline_days(demand_level: f64, task_frequency: f64, competition: f64) -> f64 {
    let base_days = 7.0;
    let demand_reduction = demand_level * 0.05;
    let extra = (task_frequency - 3.0) * 0.15 + (competition - 50.0) / 50.0;
    js_math::max(1.0, base_days - demand_reduction - extra)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn difficulty_is_capped_at_100() {
        assert_eq!(difficulty(50.0), 55.0);
        assert_eq!(difficulty(0.0), 30.0);
        assert_eq!(difficulty(200.0), 100.0);
    }

    #[test]
    fn neutral_settings_give_the_base_deadline() {
        assert_eq!(deadline_days(0.0, 3.0, 50.0), 7.0);
        assert_eq!(deadline_days(100.0, 3.0, 50.0), 2.0);
    }

    #[test]
    fn deadline_never_drops_below_one_day() {
        assert_eq!(deadline_days(100.0, 30.0, 50.0), 1.0);
        assert!(deadline_days(100.0, 3.0, 300.0) >= 1.0);
    }
}

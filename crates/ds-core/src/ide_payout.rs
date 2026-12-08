//! Project payout and XP split (src/js/game/IDESystem.js submitCode and
//! evaluateCode, #1737, #1392). Pay is the base pay times quality, floored; the XP
//! pool (difficulty x 10 x quality) is floored and split across the project's skills;
//! quality is capped at 1. JS keeps the template checks, the pattern bonuses, the
//! random draw, the money and XP writes and the skill loop.

/// Pay for a project: floor(base_pay * quality).
pub fn project_pay(base_pay: f64, quality: f64) -> f64 {
    (base_pay * quality).floor()
}

/// XP for each skill: floor(difficulty * 10 * quality / skill_count).
pub fn xp_per_skill(difficulty: f64, quality: f64, skill_count: f64) -> f64 {
    (difficulty * 10.0 * quality / skill_count).floor()
}

/// Quality after the bonuses, capped at 1 (the lower bound is handled by the caller).
pub fn quality_cap(quality: f64) -> f64 {
    crate::js_math::min(1.0, quality)
}

/// Days left before a project can be repeated: max(0, last_day + cooldown - today)
/// (IDESystem.getCooldownRemaining). The caller handles a missing or non-finite day.
pub fn cooldown_remaining(last_day: f64, cooldown: f64, today: f64) -> f64 {
    crate::js_math::max(0.0, last_day + cooldown - today)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pay_floors_base_times_quality() {
        assert_eq!(project_pay(100.0, 0.75), 75.0);
        assert_eq!(project_pay(100.0, 0.999), 99.0);
    }

    #[test]
    fn xp_splits_the_pool_across_skills() {
        assert_eq!(xp_per_skill(3.0, 0.8, 2.0), 12.0);
        assert_eq!(xp_per_skill(3.0, 0.8, 3.0), 8.0);
    }

    #[test]
    fn cooldown_counts_down_to_zero() {
        assert_eq!(cooldown_remaining(10.0, 7.0, 12.0), 5.0);
        assert_eq!(cooldown_remaining(10.0, 7.0, 30.0), 0.0);
    }

    #[test]
    fn quality_is_capped_at_one() {
        assert_eq!(quality_cap(1.3), 1.0);
        assert_eq!(quality_cap(0.7), 0.7);
    }
}

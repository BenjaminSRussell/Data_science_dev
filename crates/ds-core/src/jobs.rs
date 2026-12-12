//! JobSystem rules (from src/js/game/JobSystem.js): which career categories
//! reputation unlocks, the current job level, task reach, the skill factor,
//! pay, XP and reputation for a completed task. The catalog data, the
//! per-instance state (currentJob, activeTasks, completedTasks), the
//! characterStats/gameState side effects and grantWorkReward stay in JS.

use crate::js_math;

/// `Number(x) || 0` for a stat value, then a skill factor over the average.
/// No skills (or a missing stat source, passed as an empty slice) gives 1.
pub fn skill_factor(stat_values: &[f64]) -> f64 {
    if stat_values.is_empty() {
        return 1.0;
    }
    let sum: f64 = stat_values.iter().map(|v| js_math::or_zero(*v)).sum();
    let avg = sum / stat_values.len() as f64;
    0.8 + 0.2 * js_math::min(1.0, avg / 50.0)
}

/// Indexes of the categories whose minimum reputation is met, in list order.
pub fn qualifying(reputation: f64, min_reps: &[f64]) -> Vec<usize> {
    let rep = js_math::or_zero(reputation);
    min_reps
        .iter()
        .enumerate()
        .filter(|(_, min)| rep >= **min)
        .map(|(i, _)| i)
        .collect()
}

/// The job tier: the highest qualifying category index, or 0 when none
/// qualifies (JobSystem.updateCurrentJob).
pub fn level_index(reputation: f64, min_reps: &[f64]) -> usize {
    qualifying(reputation, min_reps).last().copied().unwrap_or(0)
}

/// Can the player handle a task of this difficulty? Up to 2 above their best
/// of intelligence/analytics per 10 points.
pub fn in_reach(difficulty: f64, intelligence: f64, analytics: f64) -> bool {
    let best = js_math::max(js_math::or_zero(intelligence), js_math::or_zero(analytics));
    difficulty <= best / 10.0 + 2.0
}

/// Quality clamped to 0..=1; a non-finite quality counts as 0.
pub fn clamp_quality(quality: f64) -> f64 {
    if !quality.is_finite() {
        return 0.0;
    }
    js_math::max(0.0, js_math::min(1.0, quality))
}

/// Pay for a completed task: floor(basePay * quality * skillFactor * clientPay).
pub fn pay(base_pay: f64, quality: f64, skill_factor: f64, client_pay_multiplier: f64) -> f64 {
    (base_pay * quality * skill_factor * client_pay_multiplier).floor()
}

/// XP for one stat: floor(amount * quality).
pub fn xp_gain(amount: f64, quality: f64) -> f64 {
    (amount * quality).floor()
}

/// Reputation at full quality: an explicit reputationReward (finite and >= 0)
/// wins; otherwise max(1, difficulty * 5). `difficulty` is already `Number(..) || 1`.
pub fn reputation_for(difficulty: f64, explicit: Option<f64>) -> f64 {
    match explicit {
        Some(e) if e.is_finite() && e >= 0.0 => e,
        _ => js_math::max(1.0, difficulty * 5.0),
    }
}

/// Reputation actually owed at this quality: Math.round(reputationFor * quality).
pub fn reputation_owed(reputation_full: f64, quality: f64) -> f64 {
    js_math::round(reputation_full * quality)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ladder_picks_highest_qualifying() {
        let mins = [0.0, 100.0, 300.0];
        assert_eq!(level_index(0.0, &mins), 0);
        assert_eq!(level_index(99.0, &mins), 0);
        assert_eq!(level_index(100.0, &mins), 1);
        assert_eq!(level_index(999.0, &mins), 2);
        assert_eq!(qualifying(150.0, &mins), vec![0, 1]);
        assert_eq!(level_index(f64::NAN, &mins), 0);
    }

    #[test]
    fn reach_uses_best_stat() {
        assert!(in_reach(4.0, 20.0, 0.0)); // 20/10 + 2 = 4
        assert!(!in_reach(5.0, 20.0, 0.0));
        assert!(in_reach(6.0, 0.0, 80.0));
        assert!(!in_reach(6.0, f64::NAN, 0.0));
    }

    #[test]
    fn skill_factor_range() {
        assert_eq!(skill_factor(&[]), 1.0);
        assert!((skill_factor(&[0.0]) - 0.8).abs() < 1e-12);
        assert!((skill_factor(&[50.0, 200.0]) - 1.0).abs() < 1e-12);
        assert!((skill_factor(&[25.0]) - 0.9).abs() < 1e-12);
    }

    #[test]
    fn quality_and_pay() {
        assert_eq!(clamp_quality(f64::INFINITY), 0.0);
        assert_eq!(clamp_quality(2.0), 1.0);
        assert_eq!(clamp_quality(-1.0), 0.0);
        assert_eq!(pay(50.0, 0.5, 1.0, 1.0), 25.0);
        assert_eq!(xp_gain(5.0, 0.5), 2.0);
    }

    #[test]
    fn reputation_rules() {
        assert_eq!(reputation_for(3.0, None), 15.0);
        assert_eq!(reputation_for(1.0, None), 5.0); // JS coerces difficulty 0 to 1 (`|| 1`) before this
        assert_eq!(reputation_for(3.0, Some(7.0)), 7.0);
        assert_eq!(reputation_for(3.0, Some(-1.0)), 15.0);
        assert_eq!(reputation_owed(15.0, 0.5), 8.0); // Math.round(7.5)
    }
}

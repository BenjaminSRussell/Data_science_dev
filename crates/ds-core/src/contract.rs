//! ContractSystem rules (src/js/game/contracts/ContractSystem.js): progress
//! per work tick, the completion gate and percentage, the early-completion
//! bonus and the reputation reward. Contract objects, bonus conditions, the
//! cleaning-bug roll and the payout side effects stay in JS.

use crate::js_math;

/// Result of one work tick on a contract
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkStep {
    /// Progress after adding the work
    pub progress: f64,
    /// True when the new progress reaches the time required
    pub complete: bool,
    /// `progress / timeRequired * 100`
    pub percent: f64,
    /// `timeRequired - progress`
    pub remaining: f64,
}

/// JS workOnContract() progress step (the work amount is already clamped)
pub fn work_step(progress: f64, amount: f64, time_required: f64) -> WorkStep {
    let progress = progress + amount;
    WorkStep {
        progress,
        complete: progress >= time_required,
        percent: (progress / time_required) * 100.0,
        remaining: time_required - progress,
    }
}

/// JS completeContract() gate: no payout until progress reaches the required
/// time. A missing or NaN value counts as 0 (Number() || 0).
pub fn work_finished(progress: f64, required: f64) -> bool {
    js_math::or_zero(progress) >= js_math::or_zero(required)
}

/// Percent shown when a contract is not finished yet: 0 without a requirement
pub fn completion_percent(progress: f64, required: f64) -> f64 {
    let required = js_math::or_zero(required);
    if required > 0.0 {
        (js_math::or_zero(progress) / required) * 100.0
    } else {
        0.0
    }
}

/// Days of early finish: deadline minus today, never below 0. A deadline that
/// is not a finite number (old saves with only a wall-clock deadline) gives 0.
pub fn days_early(deadline_day: f64, today: f64) -> f64 {
    if deadline_day.is_finite() {
        js_math::max(0.0, deadline_day - today)
    } else {
        0.0
    }
}

/// Early completion bonus: 10% of base pay, scaled by the share of the
/// required time saved, capped at the full share (#2113)
pub fn early_bonus(base_pay: f64, days_early: f64, required: f64) -> f64 {
    base_pay * 0.1 * js_math::min(days_early / required, 1.0)
}

/// Reputation granted on completion: floor(difficulty * 10), 0 when missing
pub fn reputation_reward(difficulty: f64) -> f64 {
    (js_math::or_zero(difficulty) * 10.0).floor()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn work_steps_and_gates() {
        let s = work_step(2.0, 3.0, 10.0);
        assert_eq!(s.progress, 5.0);
        assert!(!s.complete);
        assert_eq!(s.percent, 50.0);
        assert_eq!(s.remaining, 5.0);
        assert!(work_step(8.0, 2.0, 10.0).complete);
        // NaN progress from a corrupt save: not complete, percent NaN like JS
        assert!(!work_step(f64::NAN, 1.0, 10.0).complete);

        assert!(work_finished(10.0, 10.0));
        assert!(!work_finished(9.0, 10.0));
        assert!(work_finished(f64::NAN, 0.0));
        assert_eq!(completion_percent(5.0, 20.0), 25.0);
        assert_eq!(completion_percent(5.0, 0.0), 0.0);
    }

    #[test]
    fn early_bonus_and_reputation() {
        assert_eq!(days_early(20.0, 15.0), 5.0);
        assert_eq!(days_early(10.0, 15.0), 0.0);
        assert_eq!(days_early(f64::NAN, 15.0), 0.0);
        // 5 days early on a 10-day job: 10% of base * 0.5
        assert!((early_bonus(1000.0, 5.0, 10.0) - 50.0).abs() < 1e-9);
        // Capped at the full share when more days are saved than required
        assert!((early_bonus(1000.0, 30.0, 10.0) - 100.0).abs() < 1e-9);
        assert_eq!(reputation_reward(3.0), 30.0);
        assert_eq!(reputation_reward(f64::NAN), 0.0);
    }
}

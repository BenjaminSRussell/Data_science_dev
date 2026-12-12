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

/// JS acceptContract() gate `if (actual < required) fail`. NaN never counts as
/// less, so a missing reputation or a NaN required value passes, as in JS.
pub fn not_below(actual: f64, required: f64) -> bool {
    actual.is_nan() || required.is_nan() || actual >= required
}

/// JS `actual >= required` checks (bonus thresholds). NaN fails.
pub fn meets(actual: f64, required: f64) -> bool {
    actual >= required
}

/// perfect_quality bonus: the quality must be finite and at least the bar.
/// A missing or zero bar means 100 (`Number(value) || 100`).
pub fn perfect_quality(quality: f64, bar: f64) -> bool {
    let bar = if bar.is_nan() || bar == 0.0 { 100.0 } else { bar };
    quality.is_finite() && quality >= bar
}

/// Accepted contract's deadline day: accepted day plus the time required
pub fn acceptance_deadline(accepted_day: f64, time_required: f64) -> f64 {
    accepted_day + js_math::or_zero(time_required)
}

/// Bonus multiplier range check (ContractSystem.validMultiplier): a finite
/// number from 0 to 5. JS keeps the null, undefined and empty-string cases.
pub fn multiplier_in_range(n: f64) -> bool {
    n.is_finite() && (0.0..=5.0).contains(&n)
}

/// Bonus paid for one met condition: basePay * multiplier, or 0 when the
/// multiplier is out of range (ContractSystem.completeContract skips those, #1625)
pub fn bonus_amount(base_pay: f64, multiplier: f64) -> f64 {
    if multiplier_in_range(multiplier) {
        base_pay * multiplier
    } else {
        0.0
    }
}

/// completeContract payout. `bonus_amounts` has one entry per valid bonus
/// condition (0 when that condition is not met); `total` is basePay, then each
/// met bonus in order, then the early bonus
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Payout {
    pub bonus_amounts: Vec<f64>,
    pub total: f64,
}

/// `multipliers` are already validated (validMultiplier); `met` is 1 when that
/// condition holds. Pay sums in the same order the JS did, so totals match exactly
pub fn payout(base_pay: f64, multipliers: &[f64], met: &[u8], early_bonus: f64) -> Payout {
    let mut total = base_pay;
    let mut bonus_amounts = Vec::with_capacity(multipliers.len());
    for (i, &multiplier) in multipliers.iter().enumerate() {
        let is_met = met.get(i).copied().unwrap_or(0) != 0;
        let amount = if is_met {
            bonus_amount(base_pay, multiplier)
        } else {
            0.0
        };
        if is_met {
            total += amount;
        }
        bonus_amounts.push(amount);
    }
    total += early_bonus;
    Payout { bonus_amounts, total }
}

/// Work credited for one contract tick (ContractSystem.workOnContract). Work is
/// clamped to >= 0; data-cleaning work is scaled by the stage multiplier and,
/// when the roll lands under the bug chance, wasted by CLEANING_BUG_WASTE
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkAmount {
    pub amount: f64,
    pub bugged: bool,
}

/// `roll` is NaN when no rng was passed, so the bug check never fires
pub fn work_amount(work: f64, is_cleaning: bool, stage_multiplier: f64, bug_chance: f64, roll: f64) -> WorkAmount {
    let mut amount = js_math::max(0.0, js_math::or_zero(work));
    let mut bugged = false;
    if is_cleaning {
        amount *= stage_multiplier;
        if roll < bug_chance {
            amount *= crate::project::CLEANING_BUG_WASTE;
            bugged = true;
        }
    }
    WorkAmount { amount, bugged }
}

/// Inputs to ContractSystem.checkBonusCondition. JS reads the game state and
/// passes plain numbers. `value` is Number(condition.value); `reputation` is
/// Number(reputation || 0), so NaN stays NaN and never becomes 0
#[derive(Debug, Clone, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BonusInput {
    pub kind: String,
    pub value: f64,
    pub achieved: bool,
    pub quality: f64,
    pub skill_value: f64,
    pub has_skill_stats: bool,
    pub reputation: f64,
}

/// The bonus conditions that decide from numbers. early_completion and unknown
/// types are never met here (early bonus is paid separately)
pub fn bonus_condition_met(input: &BonusInput) -> bool {
    match input.kind.as_str() {
        // Fires when delivered at or above the bar; achieved always counts (#1624)
        "perfect_quality" => input.achieved || perfect_quality(input.quality, input.value),
        "skill_requirement" => input.has_skill_stats && meets(input.skill_value, js_math::or_zero(input.value)),
        "reputation_threshold" => meets(input.reputation, js_math::or_zero(input.value)),
        _ => false,
    }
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

    #[test]
    fn acceptance_and_bonus_checks() {
        assert!(!not_below(2.0, 5.0));
        assert!(not_below(5.0, 5.0));
        assert!(not_below(f64::NAN, 5.0));
        assert!(not_below(5.0, f64::NAN));
        assert!(meets(5.0, 5.0));
        assert!(!meets(f64::NAN, 0.0));
        assert!(perfect_quality(100.0, 0.0));
        assert!(!perfect_quality(99.0, 100.0));
        assert!(perfect_quality(70.0, 65.0));
        assert!(!perfect_quality(f64::INFINITY, f64::NAN));
        assert_eq!(acceptance_deadline(4.0, 6.0), 10.0);
        assert_eq!(acceptance_deadline(4.0, f64::NAN), 4.0);
    }
}

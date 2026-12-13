//! Story beat gating (src/js/game/StoryBeatsSystem.js). Each beat's trigger is a threshold or rank
//! test on numbers the game already has, and getNextBeat orders pending beats by a small rank.
//! JS keeps the state reads, the `||` defaults, the storyline lookup and the beat catalogue.

use std::cmp::Ordering;

/// `rank_increase` trigger: both bounds apply when set (#1971). With neither bound set the beat
/// never triggers; `from` needs the rank strictly above it, `to` needs it at or above.
pub fn rank_increase_met(current: f64, from: Option<f64>, to: Option<f64>) -> bool {
    if from.is_none() && to.is_none() {
        return false;
    }
    // partial_cmp is None when either side is NaN, so NaN fails both bounds exactly as
    // `!(current > f)` and `!(current >= t)` did.
    if let Some(f) = from
        && current.partial_cmp(&f) != Some(Ordering::Greater)
    {
        return false;
    }
    if let Some(t) = to
        && !matches!(current.partial_cmp(&t), Some(Ordering::Greater | Ordering::Equal))
    {
        return false;
    }
    true
}

/// `value >= threshold` for the count, rent, money, reputation and days triggers. NaN never passes.
pub fn at_least(value: f64, threshold: f64) -> bool {
    value >= threshold
}

/// `Math.abs(value) >= threshold` for the ethics trigger. NaN never passes.
pub fn abs_at_least(value: f64, threshold: f64) -> bool {
    value.abs() >= threshold
}

/// `job_obtained` trigger: `Boolean(hasJob) === (condition !== false)`. Only an explicit `false`
/// condition means "has no job" (#1499).
pub fn job_gate(has_job: bool, condition_is_false: bool) -> bool {
    has_job == !condition_is_false
}

/// Sort key used by getNextBeat: required beats first, then beats of the current act (0 is first).
pub fn beat_rank(required: bool, in_current_phase: bool) -> u8 {
    (if required { 0 } else { 2 }) + (if in_current_phase { 0 } else { 1 })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rank_increase_needs_a_bound_and_respects_both() {
        assert!(!rank_increase_met(5.0, None, None));
        assert!(rank_increase_met(1.0, Some(0.0), Some(1.0)));
        assert!(!rank_increase_met(0.0, Some(0.0), None)); // from is strict
        assert!(!rank_increase_met(0.0, None, Some(1.0)));
        assert!(rank_increase_met(6.0, None, Some(6.0)));
    }

    #[test]
    fn thresholds_are_inclusive_and_nan_never_passes() {
        assert!(at_least(10.0, 10.0));
        assert!(!at_least(f64::NAN, 0.0));
        assert!(abs_at_least(-30.0, 30.0));
        assert!(!abs_at_least(f64::NAN, 30.0));
    }

    #[test]
    fn job_gate_and_rank() {
        assert!(job_gate(true, false));
        assert!(!job_gate(true, true)); // condition:false means "no job"
        assert!(job_gate(false, true));
        assert_eq!(beat_rank(true, true), 0);
        assert_eq!(beat_rank(false, true), 2);
        assert_eq!(beat_rank(true, false), 1);
        assert_eq!(beat_rank(false, false), 3);
    }
}

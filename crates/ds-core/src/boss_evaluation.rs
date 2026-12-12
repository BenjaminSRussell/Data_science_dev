//! Demanding boss satisfaction after a task (src/js/game/work/DemandingBossSystem.js
//! evaluateTask, #1777). The base change comes from quality and on-time, the task
//! difficulty scales it (difficultyFactor), the product is rounded as Math.round
//! does, and the satisfaction is clamped to 0..100. JS keeps the coercion of the
//! task's difficulty and the boss record update.

use crate::js_math;

/// Multiplier on a satisfaction swing from the task's difficulty (0-100).
/// Neutral (1.0) when the difficulty is not a positive finite number.
pub fn difficulty_factor(difficulty: f64, change: f64) -> f64 {
    if !difficulty.is_finite() || difficulty <= 0.0 {
        return 1.0;
    }
    let hardness = (js_math::min(100.0, difficulty) - 50.0) / 100.0; // -0.5 .. +0.5
    if change >= 0.0 { 1.0 + hardness } else { 1.0 - hardness }
}

/// Satisfaction change for one completed task.
pub fn satisfaction_change(quality: f64, on_time: bool, difficulty: f64) -> f64 {
    let mut base = 0.0;
    if quality >= 80.0 {
        base += 10.0;
    } else if quality < 60.0 {
        base -= 15.0;
    }
    if on_time {
        base += 5.0;
    } else {
        base -= 10.0;
    }
    js_math::round(base * difficulty_factor(difficulty, base))
}

/// Satisfaction after a change, kept within 0..100.
pub fn satisfaction_after(current: f64, change: f64) -> f64 {
    js_math::max(0.0, js_math::min(100.0, current + change))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hard_wins_count_more_and_easy_fails_sting_less() {
        assert_eq!(satisfaction_change(90.0, true, 90.0), 21.0);
        assert_eq!(satisfaction_change(90.0, true, 50.0), 15.0);
        assert_eq!(satisfaction_change(40.0, false, 90.0), -15.0);
        assert_eq!(satisfaction_change(40.0, false, 50.0), -25.0);
        assert!(satisfaction_change(90.0, true, 90.0) > satisfaction_change(90.0, true, 20.0));
    }

    #[test]
    fn unknown_difficulty_is_neutral() {
        assert_eq!(satisfaction_change(90.0, true, f64::NAN), 15.0);
        assert_eq!(difficulty_factor(0.0, 5.0), 1.0);
    }

    #[test]
    fn satisfaction_is_clamped() {
        assert_eq!(satisfaction_after(95.0, 15.0), 100.0);
        assert_eq!(satisfaction_after(5.0, -25.0), 0.0);
        assert_eq!(satisfaction_after(50.0, 5.0), 55.0);
    }
}

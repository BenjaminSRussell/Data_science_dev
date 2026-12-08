//! ProjectSystem rules (src/js/game/ProjectSystem.js): the idle-work reminder
//! decision, the per-tick stage work formula, and the cleaning-bug chance.
//! The project objects, messages, contract catalog and the RNG stay in JS.

use crate::js_math;

/// Days without work before the reminder fires (#263)
pub const IDLE_DAYS: f64 = 3.0;
/// Minimum days between two reminders (#263)
pub const IDLE_REMIND_EVERY: f64 = 3.0;
/// Share of a tick's work wasted by a cleaning bug (LibraryEffects.js)
pub const CLEANING_BUG_WASTE: f64 = 0.5;

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IdleCheck {
    /// The last-worked day after resolving a missing value (start day, else today)
    pub last_worked_day: f64,
    pub idle_days: f64,
    /// True when a reminder should be shown (and recorded as today's reminder)
    pub remind: bool,
}

/// JS checkIdleWork() decision. Inputs are already coerced with Number().
/// A last-worked value that is not finite falls back to the start day, then
/// to today (older saves). A reminder is due once the project has been idle
/// for IDLE_DAYS and the last reminder is at least IDLE_REMIND_EVERY days old.
pub fn idle_check(day: f64, last_worked: f64, start_day: f64, last_reminder: f64) -> IdleCheck {
    let last_worked_day = if last_worked.is_finite() {
        last_worked
    } else if start_day.is_finite() {
        start_day
    } else {
        day
    };
    let idle_days = day - last_worked_day;
    // Written as `< IDLE_DAYS` so NaN keeps the JS behaviour (not early-returned)
    if idle_days < IDLE_DAYS {
        return IdleCheck {
            last_worked_day,
            idle_days,
            remind: false,
        };
    }
    let recently_reminded = last_reminder.is_finite() && day - last_reminder < IDLE_REMIND_EVERY;
    IdleCheck {
        last_worked_day,
        idle_days,
        remind: !recently_reminded,
    }
}

/// JS workOnProject() effective work for one tick:
/// max(0, (power + AI + creativity + intelligence) * hardware * library).
/// A non-numeric or NaN power counts as 0, as `Number(x) || 0` does in JS.
pub fn stage_work(
    work_power: f64,
    ai_bonus: f64,
    creativity: f64,
    intelligence_work: f64,
    hardware_multiplier: f64,
    library_multiplier: f64,
) -> f64 {
    js_math::max(
        0.0,
        (js_math::or_zero(work_power) + ai_bonus + creativity + intelligence_work)
            * hardware_multiplier
            * library_multiplier,
    )
}

/// JS cleaning-bug chance after the AI error cut: max(0, base - errorCut)
pub fn bug_chance(base: f64, error_cut: f64) -> f64 {
    js_math::max(0.0, base - error_cut)
}

/// JS completeStage() carry-over: overflow past the finished stage's cap,
/// never more than one stage's worth into the next stage (`next_max - 1`).
/// A missing or zero next cap keeps the whole overflow. Inputs are Number()-coerced.
pub fn stage_carry(progress: f64, max_progress: f64, next_max_progress: f64) -> f64 {
    let overflow = js_math::max(0.0, js_math::or_zero(progress) - js_math::or_zero(max_progress));
    if next_max_progress != 0.0 && !next_max_progress.is_nan() {
        js_math::min(overflow, next_max_progress - 1.0)
    } else {
        overflow
    }
}

/// One contract requirement: absent requirements pass, otherwise the actual
/// value must be >= the required one (NaN on either side fails, as in JS).
pub fn requirement_met(has_requirement: bool, required: f64, actual: f64) -> bool {
    !has_requirement || actual >= required
}

/// JS completeProject() reputation change: difficulty * 10 when difficulty is
/// truthy (NaN and 0 are falsy), plus ethics * 2 when ethics is a negative
/// number (shady work costs reputation, #1115). NaN ethics means "not a number".
pub fn reputation_change(difficulty: f64, ethics: f64) -> f64 {
    let base = if difficulty.is_nan() || difficulty == 0.0 {
        0.0
    } else {
        difficulty * 10.0
    };
    let shady = if ethics < 0.0 { ethics * 2.0 } else { 0.0 };
    base + shady
}

/// JS completeProject() Data Points (#1807): max(1, (difficulty || 1) * 5 +
/// stage count * 2). A falsy difficulty counts as 1.
pub fn data_points(difficulty: f64, stage_count: f64) -> f64 {
    let d = if difficulty.is_nan() || difficulty == 0.0 {
        1.0
    } else {
        difficulty
    };
    js_math::max(1.0, d * 5.0 + js_math::or_zero(stage_count) * 2.0)
}

/// Inputs to one project work tick. JS reads the AI, creativity, hardware and
/// library values (they need game state) and passes them in. `roll` is NaN when
/// no rng was passed, so the bug never fires.
#[derive(Debug, Clone, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TickInput {
    pub work_power: f64,
    pub ai_bonus: f64,
    pub creativity_work: f64,
    pub intelligence_work: f64,
    pub hardware_multiplier: f64,
    pub library_multiplier: f64,
    pub is_cleaning_stage: bool,
    pub roll: f64,
    pub bug_chance: f64,
    pub stage_progress: f64,
    pub total_progress: f64,
    pub max_progress: f64,
}

/// Result of one tick: the work credited, whether it was bugged, the new
/// stage and total progress, and whether the stage is now complete
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TickOutput {
    pub effective_work: f64,
    pub bugged: bool,
    pub stage_progress: f64,
    pub total_progress: f64,
    pub stage_complete: bool,
}

/// ProjectSystem.workOnProject after the inputs are read: stage work, the
/// cleaning-bug roll (cleaning stages only), progress totals, and the stage
/// completion check. Sums run in the same order as the JS did.
pub fn work_tick(input: &TickInput) -> TickOutput {
    let work = stage_work(
        input.work_power,
        input.ai_bonus,
        input.creativity_work,
        input.intelligence_work,
        input.hardware_multiplier,
        input.library_multiplier,
    );
    let bugged = input.is_cleaning_stage && input.roll < input.bug_chance;
    let effective_work = bugged_work(work, bugged);
    let stage_progress = input.stage_progress + effective_work;
    // (totalProgress || 0) + work, as the JS did
    let total_progress = js_math::or_zero(input.total_progress) + effective_work;
    TickOutput {
        effective_work,
        bugged,
        stage_progress,
        total_progress,
        stage_complete: stage_progress >= input.max_progress,
    }
}

/// Work left after a cleaning bug (the caller has already rolled the bug)
pub fn bugged_work(effective: f64, bugged: bool) -> f64 {
    if bugged {
        effective * CLEANING_BUG_WASTE
    } else {
        effective
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn idle_reminder_timing() {
        // Worked on day 10, today 12: not idle long enough
        assert!(!idle_check(12.0, 10.0, 10.0, f64::NAN).remind);
        // Idle 3 days, never reminded: remind
        let c = idle_check(13.0, 10.0, 10.0, f64::NAN);
        assert!(c.remind);
        assert_eq!(c.idle_days, 3.0);
        // Reminded 2 days ago: suppressed; 3 days ago: remind again
        assert!(!idle_check(15.0, 10.0, 10.0, 13.0).remind);
        assert!(idle_check(16.0, 10.0, 10.0, 13.0).remind);
    }

    #[test]
    fn missing_last_worked_falls_back() {
        // Older save with no lastWorkedDay: start day is used
        let c = idle_check(20.0, f64::NAN, 15.0, f64::NAN);
        assert_eq!(c.last_worked_day, 15.0);
        assert_eq!(c.idle_days, 5.0);
        // No start day either: today, so nothing is idle
        let d = idle_check(20.0, f64::NAN, f64::NAN, f64::NAN);
        assert_eq!(d.last_worked_day, 20.0);
        assert!(!d.remind);
    }

    #[test]
    fn work_formula_and_bugs() {
        assert_eq!(stage_work(2.0, 1.0, 0.0, 0.0, 2.0, 1.5), 9.0);
        assert_eq!(stage_work(f64::NAN, 0.0, 0.0, 0.0, 1.0, 1.0), 0.0);
        assert_eq!(stage_work(-50.0, 0.0, 0.0, 0.0, 1.0, 1.0), 0.0);
        assert_eq!(bug_chance(0.3, 0.5), 0.0);
        assert!((bug_chance(0.3, 0.1) - 0.2).abs() < 1e-12);
        assert_eq!(bugged_work(10.0, true), 5.0);
        assert_eq!(bugged_work(10.0, false), 10.0);
    }

    #[test]
    fn stage_carry_and_requirements() {
        // 12 of 10 done, next stage cap 100: carry 2
        assert_eq!(stage_carry(12.0, 10.0, 100.0), 2.0);
        // Overflow is capped to next_max - 1
        assert_eq!(stage_carry(50.0, 10.0, 5.0), 4.0);
        // No next cap keeps the whole overflow; NaN progress carries nothing
        assert_eq!(stage_carry(12.0, 10.0, f64::NAN), 2.0);
        assert_eq!(stage_carry(f64::NAN, 10.0, 100.0), 0.0);
        assert!(requirement_met(false, f64::NAN, 0.0));
        assert!(requirement_met(true, 5.0, 5.0));
        assert!(!requirement_met(true, 5.0, 4.9));
        assert!(!requirement_met(true, f64::NAN, 100.0));
    }

    #[test]
    fn completion_reputation_and_data_points() {
        assert_eq!(reputation_change(3.0, f64::NAN), 30.0);
        assert_eq!(reputation_change(3.0, -4.0), 22.0);
        assert_eq!(reputation_change(0.0, 5.0), 0.0);
        assert_eq!(reputation_change(f64::NAN, -1.0), -2.0);
        // Difficulty 2 with 3 stages: max(1, 10 + 6) = 16
        assert_eq!(data_points(2.0, 3.0), 16.0);
        // Falsy difficulty counts as 1: max(1, 5 + 0) = 5
        assert_eq!(data_points(f64::NAN, f64::NAN), 5.0);
    }
}

//! Progress of an employee's company task (src/js/game/company/CompanyManagementSystem.js
//! getEmployeeWorkStatus). Days worked are the days since the task was assigned,
//! never negative. The task difficulty is used only when it is above zero, else 1.
//! Progress is days over difficulty times productivity, clamped to 0..100, and 0
//! when the raw value is not finite (#1399). JS keeps the day count and the
//! productivity lookup and the Number() coercions.

use crate::js_math;

/// Percent progress of a company task. `assigned` is the day it was given out.
pub fn task_progress(total_days: f64, assigned: f64, difficulty: f64, productivity: f64) -> f64 {
    let days_working = js_math::max(0.0, total_days - js_math::or_zero(assigned));
    let difficulty = if difficulty > 0.0 { difficulty } else { 1.0 };
    let raw = (days_working / difficulty) * productivity;
    if raw.is_finite() {
        js_math::min(100.0, js_math::max(0.0, raw))
    } else {
        0.0
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn progress_is_days_over_difficulty_times_productivity() {
        assert_eq!(task_progress(10.0, 4.0, 2.0, 5.0), 15.0);
        assert_eq!(task_progress(10.0, 0.0, 1.0, 50.0), 100.0);
    }

    #[test]
    fn days_before_assignment_and_bad_difficulty_are_neutral() {
        assert_eq!(task_progress(3.0, 9.0, 2.0, 10.0), 0.0);
        assert_eq!(task_progress(5.0, 0.0, -4.0, 10.0), 50.0);
        assert_eq!(task_progress(5.0, 0.0, f64::NAN, 10.0), 50.0);
    }

    #[test]
    fn non_finite_progress_is_zero() {
        assert_eq!(task_progress(5.0, 0.0, 1.0, f64::NAN), 0.0);
        assert_eq!(task_progress(5.0, 0.0, 1.0, f64::INFINITY), 0.0);
    }
}

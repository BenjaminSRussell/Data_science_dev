//! Weekly company tick arithmetic (src/js/game/company/CompanyManagementSystem.js
//! processWeek, #1741, #2043). Staff and client satisfaction move by a step and
//! are kept within 0..100. A client's weekly retainer is a quarter of the monthly
//! budget, scaled by satisfaction, rounded as Math.round does. JS keeps the
//! `?? 50` default, the `|| 0` on budget, the active-project check and the
//! payroll and money updates.

use crate::js_math;

/// Satisfaction after a weekly step, kept within 0..100.
pub fn satisfaction_step(current: f64, delta: f64) -> f64 {
    js_math::max(0.0, js_math::min(100.0, current + delta))
}

/// Weekly retainer for a client: a quarter of the budget, scaled by satisfaction.
pub fn retainer_revenue(budget: f64, satisfaction: f64) -> f64 {
    js_math::round(budget / 4.0 * (satisfaction / 100.0))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn satisfaction_steps_stay_within_bounds() {
        assert_eq!(satisfaction_step(50.0, 2.0), 52.0);
        assert_eq!(satisfaction_step(3.0, -5.0), 0.0);
        assert_eq!(satisfaction_step(98.0, 5.0), 100.0);
    }

    #[test]
    fn retainer_is_a_quarter_of_budget_scaled_by_satisfaction() {
        assert_eq!(retainer_revenue(5000.0, 100.0), 1250.0);
        assert_eq!(retainer_revenue(5000.0, 50.0), 625.0);
        assert_eq!(retainer_revenue(3000.0, 30.0), 225.0);
    }
}

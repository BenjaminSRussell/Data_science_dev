//! Effective productivity of a company employee (src/js/game/company/CompanyManagementSystem.js
//! getEffectiveProductivity, #2043). Satisfaction scales output: 50 is neutral,
//! 0 halves it, 100 is +50%. JS keeps the `|| 0` on productivity and the
//! finite-number check on satisfaction (default 50), so this is the product only.

/// Productivity times the satisfaction factor (0.5 at 0, 1.0 at 50, 1.5 at 100).
pub fn effective_productivity(productivity: f64, satisfaction: f64) -> f64 {
    productivity * (0.5 + satisfaction / 100.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn satisfaction_scales_output_around_fifty() {
        assert_eq!(effective_productivity(40.0, 50.0), 40.0);
        assert_eq!(effective_productivity(40.0, 0.0), 20.0);
        assert_eq!(effective_productivity(40.0, 100.0), 60.0);
    }

    #[test]
    fn zero_productivity_stays_zero() {
        assert_eq!(effective_productivity(0.0, 80.0), 0.0);
    }
}

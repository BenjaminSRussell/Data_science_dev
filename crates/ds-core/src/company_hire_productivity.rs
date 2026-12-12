//! Productivity of a candidate at hiring (src/js/game/company/CompanyManagementSystem.js
//! calculateProductivity). The average skill level across the company's skills,
//! plus half the company's skill points (skills learned at events), is kept between
//! the minimum productivity and 100. JS keeps the per-skill coercions (a missing
//! level counts as 0) and the skill-point read.

use crate::js_math;

/// Hiring productivity: average skill level plus half the skill points, clamped to min..100.
pub fn hire_productivity(skill_levels: &[f64], skill_points: f64, min_productivity: f64) -> f64 {
    let total = skill_levels.iter().fold(0.0, |acc, level| acc + level);
    let skill_bonus = skill_points * 0.5;
    let value = total / skill_levels.len() as f64 + skill_bonus;
    js_math::min(100.0, js_math::max(min_productivity, value))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn average_skill_plus_points_bonus() {
        assert_eq!(hire_productivity(&[7.0, 7.0, 7.0, 7.0, 7.0, 7.0, 7.0], 0.0, 5.0), 7.0);
        assert_eq!(hire_productivity(&[0.0; 7], 16.0, 5.0), 8.0);
    }

    #[test]
    fn clamped_between_minimum_and_one_hundred() {
        assert_eq!(hire_productivity(&[0.0; 7], 0.0, 5.0), 5.0);
        assert_eq!(hire_productivity(&[100.0; 7], 0.0, 5.0), 100.0);
        assert_eq!(hire_productivity(&[50.0; 7], 200.0, 5.0), 100.0);
    }
}

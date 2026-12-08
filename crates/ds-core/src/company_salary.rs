//! Salary for hiring a candidate (src/js/game/company/CompanyManagementSystem.js
//! calculateSalary, #1011). The base is 500, plus 100 per skill level across the
//! company's skills, plus 50 per year of experience. JS keeps the per-skill and
//! experience coercions (a missing value counts as 0) and the affordability check.

/// Hiring salary: base 500, 100 per skill level, 50 per year of experience.
pub fn hire_salary(skill_levels: &[f64], experience: f64) -> f64 {
    let skill_bonus = skill_levels.iter().fold(0.0, |acc, level| acc + level * 100.0);
    500.0 + skill_bonus + experience * 50.0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn base_salary_with_no_skills_or_experience() {
        assert_eq!(hire_salary(&[0.0; 7], 0.0), 500.0);
    }

    #[test]
    fn skills_and_experience_add_to_the_base() {
        assert_eq!(hire_salary(&[1.0, 2.0, 0.0, 0.0, 0.0, 0.0, 0.0], 2.0), 900.0);
        assert_eq!(hire_salary(&[5.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], 0.0), 1000.0);
    }
}

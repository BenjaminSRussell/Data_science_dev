//! Working-together bonus for a project (src/js/game/romance/RomanceProgressionSystem.js
//! projectBonus, #125). JS reads the project's difficulty and decides whether
//! the partner's job words match the project's field; this module does the
//! numeric part: difficulty clamped to 1..10, 1.25 plus 0.05 per step, plus
//! 0.1 on a field match, rounded to two decimals as Math.round did.

use crate::js_math;

/// Lowest and highest difficulty the bonus scales with
pub const MIN_DIFFICULTY: f64 = 1.0;
pub const MAX_DIFFICULTY: f64 = 10.0;
/// Bonus at the lowest difficulty, before the field match
pub const BASE_BONUS: f64 = 1.25;
/// Added per difficulty step
pub const PER_DIFFICULTY: f64 = 0.05;
/// Added when the partner's job matches the project's field
pub const FIELD_MATCH_BONUS: f64 = 0.1;

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BonusInput {
    /// Project difficulty already coerced by JS with Number(..) || 5
    pub difficulty: f64,
    /// True when a job word from the partner matches the project's field
    pub field_match: bool,
}

/// Working-together multiplier, rounded to two decimals.
pub fn project_bonus(input: &BonusInput) -> f64 {
    let difficulty = js_math::min(MAX_DIFFICULTY, js_math::max(MIN_DIFFICULTY, input.difficulty));
    let mut bonus = BASE_BONUS + difficulty * PER_DIFFICULTY;
    if input.field_match {
        bonus += FIELD_MATCH_BONUS;
    }
    js_math::round(bonus * 100.0) / 100.0
}

#[cfg(test)]
mod tests {
    use super::*;

    fn bonus(difficulty: f64, field_match: bool) -> f64 {
        project_bonus(&BonusInput {
            difficulty,
            field_match,
        })
    }

    #[test]
    fn bonus_range_is_1_25_to_1_85() {
        assert_eq!(bonus(1.0, false), 1.3);
        assert_eq!(bonus(10.0, false), 1.75);
        assert_eq!(bonus(10.0, true), 1.85);
    }

    #[test]
    fn difficulty_is_clamped() {
        assert_eq!(bonus(-5.0, false), bonus(1.0, false));
        assert_eq!(bonus(99.0, false), bonus(10.0, false));
    }
}

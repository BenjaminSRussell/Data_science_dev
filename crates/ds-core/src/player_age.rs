//! Player age from the in-game day (src/js/game/dialogue/RelationshipDialogueSystem.js
//! getPlayerAge, #2081). The start age plus one year per 365 days past the first day,
//! never below the start. JS keeps the explicit playerAge read and the day coercion.

use crate::js_math;

/// Age from a start age and the current day: start + floor(max(0, days - 1) / 365).
pub fn player_age(start_age: f64, days: f64) -> f64 {
    start_age + (js_math::max(0.0, days - 1.0) / 365.0).floor()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn first_day_is_the_start_age() {
        assert_eq!(player_age(22.0, 1.0), 22.0);
    }

    #[test]
    fn ages_one_year_per_365_days() {
        assert_eq!(player_age(22.0, 365.0), 22.0);
        assert_eq!(player_age(22.0, 366.0), 23.0);
    }

    #[test]
    fn days_before_the_first_do_not_lower_the_age() {
        assert_eq!(player_age(22.0, 0.0), 22.0);
        assert_eq!(player_age(22.0, -50.0), 22.0);
    }
}

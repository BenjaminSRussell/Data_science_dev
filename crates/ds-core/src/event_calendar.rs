//! Game calendar arithmetic for events (src/js/game/events/EventSystem.js
//! absoluteDay and dayOfYearToDate, #2413). The game year has 12 months of 30 days,
//! so 360 days. JS keeps the coercions of its inputs (a missing year is 1, a
//! missing month 0, a missing day 1, a missing day of year 0).

use crate::js_math;

pub const DAYS_PER_YEAR: f64 = 360.0;
pub const DAYS_PER_MONTH: f64 = 30.0;

/// Absolute game day (TimeManager.totalDays numbering) for a year, month and day.
pub fn absolute_day(year: f64, month: f64, day: f64) -> f64 {
    (js_math::max(1.0, year) - 1.0) * DAYS_PER_YEAR + month * DAYS_PER_MONTH + day
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn first_day_of_the_first_year_is_one() {
        assert_eq!(absolute_day(1.0, 0.0, 1.0), 1.0);
    }

    #[test]
    fn months_and_years_add_their_days() {
        assert_eq!(absolute_day(2.0, 3.0, 15.0), 465.0);
        assert_eq!(absolute_day(3.0, 0.0, 1.0), 721.0);
    }

    #[test]
    fn years_below_one_count_as_year_one() {
        assert_eq!(absolute_day(0.0, 0.0, 1.0), 1.0);
        assert_eq!(absolute_day(-4.0, 0.0, 1.0), 1.0);
    }
}

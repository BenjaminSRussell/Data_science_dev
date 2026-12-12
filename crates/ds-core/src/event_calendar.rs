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

/// Month (0-based) and day (1-based) for a day of the year on the 12 x 30 calendar.
/// The day is floored, clamped at 0 and wrapped at 360. A non-finite day gives NaN parts.
pub fn day_of_year_to_date(day_of_year: f64) -> [f64; 2] {
    let d = js_math::max(0.0, day_of_year.floor()) % DAYS_PER_YEAR;
    [(d / DAYS_PER_MONTH).floor(), (d % DAYS_PER_MONTH) + 1.0]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn day_of_year_splits_into_month_and_day() {
        assert_eq!(day_of_year_to_date(0.0), [0.0, 1.0]);
        assert_eq!(day_of_year_to_date(29.0), [0.0, 30.0]);
        assert_eq!(day_of_year_to_date(30.0), [1.0, 1.0]);
        assert_eq!(day_of_year_to_date(42.0), [1.0, 13.0]);
        assert_eq!(day_of_year_to_date(365.0), [0.0, 6.0]);
    }

    #[test]
    fn day_of_year_clamps_negative_and_floors_fractions() {
        assert_eq!(day_of_year_to_date(-5.0), [0.0, 1.0]);
        assert_eq!(day_of_year_to_date(31.9), [1.0, 2.0]);
    }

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

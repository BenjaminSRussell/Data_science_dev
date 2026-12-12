//! World event timing (src/js/game/WorldEventManager.js). An event started on `day` with a
//! `duration` expires on `day + duration`, and a duration that is missing or zero counts as one
//! day (JS `duration || 1`). An event is still running while `today < expiry`. JS keeps the
//! random roll, the effects and the history bookkeeping.

/// Expiry day for an event started on `day` lasting `duration` days. A duration that is zero
/// or NaN (missing in JS) counts as one day, as `duration || 1` does.
pub fn expiry_day(day: f64, duration: f64) -> f64 {
    let days = if duration == 0.0 || duration.is_nan() {
        1.0
    } else {
        duration
    };
    day + days
}

/// Whether an event that expires on `expiry` is still running on `today`.
pub fn still_running(today: f64, expiry: f64) -> bool {
    today < expiry
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn expiry_adds_duration() {
        assert_eq!(expiry_day(10.0, 7.0), 17.0);
        assert_eq!(expiry_day(0.0, 14.0), 14.0);
    }

    #[test]
    fn missing_or_zero_duration_is_one_day() {
        assert_eq!(expiry_day(5.0, 0.0), 6.0);
        assert_eq!(expiry_day(5.0, f64::NAN), 6.0);
    }

    #[test]
    fn running_until_expiry_day() {
        assert!(still_running(16.0, 17.0));
        assert!(!still_running(17.0, 17.0));
        assert!(!still_running(f64::NAN, 17.0));
    }
}

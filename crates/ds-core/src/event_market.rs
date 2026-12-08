//! Size of the random stock events (src/js/game/events/EventSystem.js
//! scheduleStockEvents, #1704). A crash drops 20 to 70 points and a bull run gains
//! 10 to 40, both scaled from one uniform draw in [0, 1). JS keeps the draws and
//! their order.

/// Crash severity for a uniform draw `r` in [0, 1): 20 + 50 r.
pub fn crash_severity(r: f64) -> f64 {
    r * 50.0 + 20.0
}

/// Bull-market boost for a uniform draw `r` in [0, 1): 10 + 30 r.
pub fn bull_boost(r: f64) -> f64 {
    r * 30.0 + 10.0
}

/// Day of the year for a uniform draw `r` in [0, 1): floor(365 r).
pub fn random_day(r: f64) -> f64 {
    (r * 365.0).floor()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn crash_spans_twenty_to_seventy() {
        assert_eq!(crash_severity(0.0), 20.0);
        assert_eq!(crash_severity(0.5), 45.0);
    }

    #[test]
    fn random_day_spans_the_year() {
        assert_eq!(random_day(0.0), 0.0);
        assert_eq!(random_day(0.5), 182.0);
        assert_eq!(random_day(0.999999), 364.0);
    }

    #[test]
    fn bull_spans_ten_to_forty() {
        assert_eq!(bull_boost(0.0), 10.0);
        assert_eq!(bull_boost(0.5), 25.0);
    }
}

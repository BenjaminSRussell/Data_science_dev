//! Paper gain from a market manipulation (src/js/game/CrimeSystem.js
//! manipulateAndMeasure, #904): the price move times the shares held, rounded to
//! cents. JS keeps the stock reads, the manipulation call and the `|| 0` of the
//! share count.

use crate::js_math;

/// Gain on `owned` shares for a move from `before` to `after`, rounded to two decimals.
pub fn paper_gain(before: f64, after: f64, owned: f64) -> f64 {
    js_math::round((after - before) * owned * 100.0) / 100.0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn gain_is_move_times_shares() {
        assert_eq!(paper_gain(10.0, 12.5, 4.0), 10.0);
    }

    #[test]
    fn gain_rounds_to_cents() {
        assert_eq!(paper_gain(1.0, 1.0001, 3.0), 0.0);
        assert_eq!(paper_gain(1.0, 1.0051, 1.0), 0.01);
    }

    #[test]
    fn loss_is_negative() {
        assert_eq!(paper_gain(20.0, 15.0, 2.0), -10.0);
    }
}

//! Dirty data rules (src/js/game/data/DirtyDataSystem.js). An action is caught when a roll in
//! [0, 1) times 100 is below its risk percentage. Getting caught doubles the (negative)
//! reputation change. Reputation is floored at zero with Math.max, which keeps NaN as NaN. JS
//! keeps the option table, the random roll, the coercions and the legal and money bookkeeping.

/// Whether an action with `risk` percent is caught on a roll in [0, 1).
pub fn is_caught(roll: f64, risk: f64) -> bool {
    roll * 100.0 < risk
}

/// Reputation change when caught: the action's reputation effect, doubled.
pub fn caught_reputation_delta(delta: f64) -> f64 {
    delta * 2.0
}

/// max(0, current + delta), keeping NaN as NaN the way Math.max does.
pub fn reputation_after(current: f64, delta: f64) -> f64 {
    let sum = current + delta;
    if sum.is_nan() {
        sum
    } else if sum < 0.0 {
        0.0
    } else {
        sum
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn caught_below_risk_only() {
        assert!(is_caught(0.29, 30.0));
        assert!(!is_caught(0.30, 30.0));
        assert!(!is_caught(0.99, 60.0));
    }

    #[test]
    fn caught_doubles_the_penalty() {
        assert_eq!(caught_reputation_delta(-10.0), -20.0);
    }

    #[test]
    fn reputation_never_below_zero() {
        assert_eq!(reputation_after(5.0, -20.0), 0.0);
        assert_eq!(reputation_after(50.0, -20.0), 30.0);
        assert!(reputation_after(f64::NAN, 1.0).is_nan());
    }
}

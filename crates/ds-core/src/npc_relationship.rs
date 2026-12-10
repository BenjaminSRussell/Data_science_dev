//! NPC relationship arithmetic (src/js/game/NPCManager.js). A change is scaled, the whole points
//! are applied (truncated toward zero) and the fraction is carried to the next change, rounded to
//! three decimals. The level is held in 0..=100 (NaN stays NaN, as Math.min/max do). A carry is
//! dropped when the level sits on a bound it would push past. A liked gift's gain tapers above 60
//! and 85 relationship. JS keeps the NPC records, personality lookup, breakdown and dialogue state.

/// Held in 0..=100; NaN is returned unchanged, as Math.max(0, Math.min(100, v)) does.
pub fn relationship_clamp(v: f64) -> f64 {
    // + 0.0 turns -0.0 into +0.0, as Math.max(0, x) does in JS
    v.clamp(0.0, 100.0) + 0.0
}

/// Whole points applied from a scaled change: truncation toward zero.
pub fn relationship_applied(exact: f64) -> f64 {
    exact.trunc()
}

/// Carried fraction: (exact - applied) rounded to three decimals, half up as Math.round does.
pub fn relationship_carry(exact: f64, applied: f64) -> f64 {
    js_round((exact - applied) * 1000.0) / 1000.0
}

/// Math.round: half toward +infinity, and -0 for results in [-0.5, 0) as JS returns.
fn js_round(x: f64) -> f64 {
    let r = (x + 0.5).floor();
    if r == 0.0 && x < 0.0 { -0.0 } else { r }
}

/// Carry is dropped when the level is at 100 with a positive carry, or at 0 with a negative one.
pub fn carry_at_bound(level: f64, carry: f64) -> f64 {
    if (level == 100.0 && carry > 0.0) || (level == 0.0 && carry < 0.0) {
        0.0
    } else {
        carry
    }
}

/// Gift gain for a current relationship: base, tapered to max(3, base * 0.5) above 60, then to
/// max(2, base * 0.3) above 85 (the second step applies to the base, as in the JS).
pub fn gift_gain(base: f64, rel: f64) -> f64 {
    let mut adjusted = base;
    if rel > 60.0 {
        adjusted = (base * 0.5).max(3.0);
    }
    if rel > 85.0 {
        adjusted = (base * 0.3).max(2.0);
    }
    adjusted
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn clamp_normalises_negative_zero() {
        assert!(relationship_clamp(-0.0).is_sign_positive());
        assert!(relationship_clamp(-0.4_f64.round()).is_sign_positive());
    }

    #[test]
    fn clamp_bounds_and_nan() {
        assert_eq!(relationship_clamp(120.0), 100.0);
        assert_eq!(relationship_clamp(-4.0), 0.0);
        assert_eq!(relationship_clamp(42.0), 42.0);
        assert!(relationship_clamp(f64::NAN).is_nan());
    }

    #[test]
    fn applied_truncates_and_carry_keeps_fraction() {
        assert_eq!(relationship_applied(2.7), 2.0);
        assert_eq!(relationship_applied(-2.7), -2.0);
        assert_eq!(relationship_carry(2.7, 2.0), 0.7);
        assert_eq!(relationship_carry(-2.25, -2.0), -0.25);
    }

    #[test]
    fn carry_dropped_at_bounds_only_when_pushing_past() {
        assert_eq!(carry_at_bound(100.0, 0.5), 0.0);
        assert_eq!(carry_at_bound(100.0, -0.5), -0.5);
        assert_eq!(carry_at_bound(0.0, -0.5), 0.0);
        assert_eq!(carry_at_bound(0.0, 0.5), 0.5);
    }

    #[test]
    fn gift_taper_steps() {
        assert_eq!(gift_gain(15.0, 30.0), 15.0);
        assert_eq!(gift_gain(15.0, 70.0), 7.5);
        assert_eq!(gift_gain(5.0, 70.0), 3.0);
        assert_eq!(gift_gain(15.0, 90.0), 4.5);
        assert_eq!(gift_gain(5.0, 90.0), 2.0);
    }
}

//! Stock market screen rules (src/js/helpers/StockMarketHelpers.js). An index's change
//! since its last reading, the percent shown for a change, the volume unit, when the shady
//! dealings open, the arrest (sentence, fine, reputation lost and the fine actually
//! charged), and the jail guard's bribe. JS keeps the DOM, prompts, toasts, Math.random
//! and the number formatting.
//!
//! Comparisons follow JS: NaN fails every comparison and min/max follow Math.min/max.

use crate::js_math;

/// Ethics below which the shady dealings and the illegal trade buttons show.
pub const SHADY_ETHICS: f64 = -10.0;
/// Days in jail before a lawyer's reduction.
pub const BASE_SENTENCE: f64 = 30.0;
/// Fine before a lawyer's reduction.
pub const BASE_FINE: f64 = 5000.0;
/// What the guard's bribe costs.
pub const BRIBE_COST: f64 = 5000.0;
/// Days added when the bribe fails.
pub const BRIBE_FAIL_DAYS: f64 = 7.0;

/// An index's change since its previous reading: [change, percent]. The percent is 0
/// unless the previous value is positive.
pub fn index_change(value: f64, previous: f64) -> [f64; 2] {
    let change = value - previous;
    [change, if previous > 0.0 { change / previous * 100.0 } else { 0.0 }]
}

/// A percent change as shown: [value, positive], the value 0 when not finite, and
/// positive when the value is 0 or more.
pub fn percent_shown(pct: f64) -> (f64, bool) {
    let value = if pct.is_finite() { pct } else { 0.0 };
    (value, value >= 0.0)
}

/// Volume unit: [scaled value, unit] with unit 2 millions, 1 thousands, 0 as is. JS passes
/// `Number(volume) || 0`.
pub fn volume_unit(volume: f64) -> [f64; 2] {
    if volume >= 1_000_000.0 {
        [volume / 1_000_000.0, 2.0]
    } else if volume >= 1000.0 {
        [volume / 1000.0, 1.0]
    } else {
        [volume, 0.0]
    }
}

/// The shady dealings open below -10 ethics.
pub fn shady_unlocked(ethics: f64) -> bool {
    ethics < SHADY_ETHICS
}

/// An arrest's outcome.
#[derive(Debug, Clone, Copy, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Arrest {
    /// Days in jail: at least one.
    pub sentence: f64,
    pub fine: f64,
    /// Reputation after the arrest.
    pub reputation: f64,
    /// The fine actually taken: never more than the cash on hand, never below 0.
    pub charged: f64,
}

/// handleArrest's numbers for a lawyer's reduction (0..1), the reputation (`rep || 0`) and
/// money (`money || 0`).
pub fn arrest(reduction: f64, reputation: f64, money: f64) -> Arrest {
    let keep = 1.0 - reduction;
    let sentence = js_math::max(1.0, (BASE_SENTENCE * keep).floor());
    let fine = (BASE_FINE * keep).floor();
    let rep_loss = 0.5 * keep;
    Arrest {
        sentence,
        fine,
        reputation: (reputation * (1.0 - rep_loss)).floor(),
        charged: js_math::max(0.0, js_math::min(fine, money.floor())),
    }
}

/// Whether the player is serving a sentence (a bribe needs one; serving ends at 0).
pub fn in_jail(sentence: f64) -> bool {
    sentence > 0.0
}

/// Whether the sentence is served (serving stops at 0; NaN keeps serving, as in JS).
pub fn sentence_done(sentence: f64) -> bool {
    sentence <= 0.0
}

/// Whether the player can pay the guard.
pub fn can_bribe(money: f64) -> bool {
    money >= BRIBE_COST || money.is_nan()
}

/// The bribe works when its draw is over one half.
pub fn bribe_works(draw: f64) -> bool {
    draw > 0.5
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn screen_numbers() {
        assert_eq!(index_change(110.0, 100.0), [10.0, 10.0]);
        assert_eq!(index_change(5.0, 0.0), [5.0, 0.0]);
        assert_eq!(percent_shown(f64::NAN), (0.0, true));
        assert_eq!(percent_shown(-0.5), (-0.5, false));
        assert_eq!(volume_unit(2_500_000.0), [2.5, 2.0]);
        assert_eq!(volume_unit(999.0), [999.0, 0.0]);
        assert!(shady_unlocked(-11.0) && !shady_unlocked(-10.0) && !shady_unlocked(f64::NAN));
    }

    #[test]
    fn arrest_and_bribe() {
        let a = arrest(0.0, 101.0, 3000.7);
        assert_eq!(
            a,
            Arrest {
                sentence: 30.0,
                fine: 5000.0,
                reputation: 50.0,
                charged: 3000.0
            }
        );
        let b = arrest(0.99, 100.0, 9000.0);
        assert_eq!(b.sentence, 1.0);
        assert_eq!(b.fine, (5000.0 * (1.0 - 0.99f64)).floor());
        assert_eq!(arrest(0.5, 0.0, -50.0).charged, 0.0);
        assert!(in_jail(1.0) && !in_jail(0.0) && !in_jail(f64::NAN));
        assert!(sentence_done(0.0) && !sentence_done(f64::NAN));
        assert!(can_bribe(5000.0) && !can_bribe(4999.0) && can_bribe(f64::NAN));
        assert!(bribe_works(0.51) && !bribe_works(0.5));
    }
}

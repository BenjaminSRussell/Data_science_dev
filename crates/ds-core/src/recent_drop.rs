//! Net relationship loss over the recent window
//! (src/js/game/dialogue/EmotionalBreakdownSystem.js checkRecentRelationshipDrop,
//! #2070). JS prunes the event list to the window and passes the deltas in
//! order. The deltas are summed from the first to the last, as reduce did, and
//! a net loss comes back as a positive number; a net gain or zero gives 0.

/// Positive net loss for the deltas in order; 0 when the net is not negative.
pub fn net_loss(deltas: &[f64]) -> f64 {
    let net = deltas.iter().fold(0.0, |sum, delta| sum + delta);
    if net < 0.0 { -net } else { 0.0 }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn net_loss_is_the_negated_negative_total() {
        assert_eq!(net_loss(&[-5.0, -3.0]), 8.0);
        assert_eq!(net_loss(&[-5.0, 3.0]), 2.0);
    }

    #[test]
    fn net_gain_or_zero_is_zero() {
        assert_eq!(net_loss(&[5.0, -3.0]), 0.0);
        assert_eq!(net_loss(&[]), 0.0);
        assert_eq!(net_loss(&[4.0, -4.0]), 0.0);
    }
}

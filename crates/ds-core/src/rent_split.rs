//! Roommate rent split (src/js/game/social/RoommateSystem.js splitRent and
//! playerRentShare). JS coerces the rent with Math.max(0, Number(x) || 0) and
//! the split with Number(); this module does the arithmetic. The split is
//! clamped to 0..1, and a non-finite split falls back to an even 50/50.

use crate::js_math;

/// Split used when the configured split is not a finite number
pub const FALLBACK_SPLIT: f64 = 0.5;

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SplitInput {
    /// Total rent, already coerced by JS to a number >= 0
    pub total: f64,
    /// The configured player split (Number of rentSplit); may be NaN
    pub rent_split: f64,
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SplitOutput {
    /// Player's share, unrounded
    pub player: f64,
    /// Roommate's share, total minus the unrounded player share
    pub roommate: f64,
    /// Player's share rounded with Math.round, as playerRentShare uses it
    pub rounded_player: f64,
}

/// Split total rent between the player and the roommate.
pub fn split(input: &SplitInput) -> SplitOutput {
    let clamped = js_math::max(0.0, js_math::min(1.0, input.rent_split));
    let share = if clamped.is_finite() { clamped } else { FALLBACK_SPLIT };
    let player = input.total * share;
    SplitOutput {
        player,
        roommate: input.total - player,
        rounded_player: js_math::round(player),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn run(total: f64, rent_split: f64) -> SplitOutput {
        split(&SplitInput { total, rent_split })
    }

    #[test]
    fn even_split_halves_rent() {
        let s = run(1000.0, 0.5);
        assert_eq!(s.player, 500.0);
        assert_eq!(s.roommate, 500.0);
    }

    #[test]
    fn split_is_clamped_to_zero_one() {
        assert_eq!(run(100.0, 2.0).player, 100.0);
        assert_eq!(run(100.0, -1.0).player, 0.0);
    }

    #[test]
    fn non_finite_split_falls_back_to_half() {
        assert_eq!(run(100.0, f64::NAN).player, 50.0);
    }

    #[test]
    fn rounded_player_uses_math_round() {
        // 33.33 * 0.5 = 16.665 rounds to 17
        assert_eq!(run(33.33, 0.5).rounded_player, 17.0);
    }
}

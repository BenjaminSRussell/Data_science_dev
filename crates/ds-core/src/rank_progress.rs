//! Progress toward the next rank (src/js/game/GameState.js progressToNextRank). The
//! share of the reputation span covered, as a percentage clamped to 0..100. JS keeps
//! the rank lookups and the "no next rank" guard.

use crate::js_math;

/// Percent of the way from `current_req` to `next_req` that `reputation` has reached,
/// clamped to 0..100.
pub fn rank_progress(reputation: f64, current_req: f64, next_req: f64) -> f64 {
    let progress = ((reputation - current_req) / (next_req - current_req)) * 100.0;
    js_math::min(100.0, js_math::max(0.0, progress))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn progress_is_the_share_of_the_span() {
        assert_eq!(rank_progress(50.0, 0.0, 200.0), 25.0);
    }

    #[test]
    fn progress_is_clamped_to_the_span() {
        assert_eq!(rank_progress(-10.0, 0.0, 200.0), 0.0);
        assert_eq!(rank_progress(300.0, 0.0, 200.0), 100.0);
    }
}

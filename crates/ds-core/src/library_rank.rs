//! Library unlock rank check (src/js/ui/UIUpdater.js libraryRankMet, #1271). A library
//! is open once the player's rank index reaches its required level minus one. JS keeps
//! the coercions of both inputs.

/// Whether `rank_index` meets a library's `req_level`: rank >= req_level - 1.
pub fn rank_met(rank_index: f64, req_level: f64) -> bool {
    rank_index >= req_level - 1.0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn level_one_needs_rank_zero() {
        assert!(rank_met(0.0, 1.0));
    }

    #[test]
    fn higher_requirement_needs_higher_rank() {
        assert!(!rank_met(2.0, 4.0));
        assert!(rank_met(3.0, 4.0));
    }

    #[test]
    fn nan_never_meets() {
        assert!(!rank_met(f64::NAN, 1.0));
    }
}

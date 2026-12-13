//! Map unlock and follower rules (src/js/game/MapProgressionSystem.js). Each unlock is a conjunction
//! of threshold tests on days, reputation and money; the mid-game unlock does not look at money (a
//! negative balance must not block it). NPC followers need relationship above 70, and above 85 or a
//! romance NPC to follow. JS keeps the catalogue, the messages and the world-map plumbing.

/// `checkMapUnlocks`, mid-game: days and reputation only.
pub fn mid_unlock_met(days: f64, reputation: f64, req_days: f64, req_reputation: f64) -> bool {
    days >= req_days && reputation >= req_reputation
}

/// `checkMapUnlocks`, end-game: days, reputation and money.
pub fn end_unlock_met(
    days: f64,
    reputation: f64,
    money: f64,
    req_days: f64,
    req_reputation: f64,
    req_money: f64,
) -> bool {
    days >= req_days && reputation >= req_reputation && money >= req_money
}

/// `getNPCsThatFollow`: a met NPC with relationship above 70 is a candidate.
pub fn follows_candidate(relationship: f64) -> bool {
    relationship > 70.0
}

/// `willFollow`: relationship above 85, or a romance NPC.
pub fn will_follow(relationship: f64, is_romance: bool) -> bool {
    relationship > 85.0 || is_romance
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mid_unlock_ignores_money() {
        assert!(mid_unlock_met(30.0, 100.0, 30.0, 100.0));
        assert!(!mid_unlock_met(29.0, 100.0, 30.0, 100.0));
        assert!(!mid_unlock_met(30.0, 99.0, 30.0, 100.0));
    }

    #[test]
    fn end_unlock_needs_money_too() {
        assert!(end_unlock_met(90.0, 500.0, 10000.0, 90.0, 500.0, 10000.0));
        assert!(!end_unlock_met(90.0, 500.0, 9999.0, 90.0, 500.0, 10000.0));
    }

    #[test]
    fn follower_thresholds_are_strict() {
        assert!(!follows_candidate(70.0));
        assert!(follows_candidate(70.5));
        assert!(!will_follow(85.0, false));
        assert!(will_follow(85.5, false));
        assert!(will_follow(10.0, true));
    }
}

//! Bounded NPC dialogue history (src/js/game/NPCManager.js, recordInteraction). Both the saved
//! interaction log and the per-NPC state history keep the last 20 entries: after a push, the
//! oldest entry is dropped while the length is above the cap.

pub const HISTORY_CAP: f64 = 20.0;

/// True when the log must drop its oldest entry after a push.
pub fn history_should_trim(len: f64) -> bool {
    len > HISTORY_CAP
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn trims_only_above_the_cap() {
        assert!(!history_should_trim(0.0));
        assert!(!history_should_trim(20.0));
        assert!(history_should_trim(21.0));
    }
}

//! Research paper notification rules (src/js/game/research/ResearchPaperNotificationSystem.js).
//! Whether the AI storyline has reached a paper's phase, when a scheduled paper is due, and the
//! XP for reading one. JS keeps the paper table, the schedule, the inbox, toasts and saves.

/// XP for reading a paper the first time.
pub const READ_XP: f64 = 5.0;
/// XP for reading a breakthrough paper the first time.
pub const BREAKTHROUGH_READ_XP: f64 = 15.0;

/// Whether the storyline phase at `current` (its index in PHASE_ORDER, -1 when unknown) has
/// reached `required`. An unknown required phase is always reached.
pub fn phase_reached(current: i32, required: i32) -> bool {
    required == -1 || current >= required
}

/// Whether a scheduled paper is due today: its day has come, and a paper that waits on the
/// storyline only waits while the storyline has a phase that has not reached it.
pub fn paper_due(current_day: f64, unlock_day: f64, requires_phase: bool, has_phase: bool, reached: bool) -> bool {
    let day_come = current_day >= unlock_day || current_day.is_nan() || unlock_day.is_nan();
    day_come && !(requires_phase && has_phase && !reached)
}

/// XP for reading a paper the first time.
pub fn read_xp(breakthrough: bool) -> f64 {
    if breakthrough { BREAKTHROUGH_READ_XP } else { READ_XP }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn phases_due_xp() {
        assert!(phase_reached(2, 1) && phase_reached(-1, -1) && !phase_reached(-1, 0));
        assert!(paper_due(50.0, 50.0, true, true, true));
        assert!(!paper_due(49.0, 50.0, false, false, false));
        assert!(!paper_due(60.0, 50.0, true, true, false));
        assert!(paper_due(60.0, 50.0, true, false, false));
        assert!(paper_due(f64::NAN, 50.0, false, false, false));
        assert_eq!(read_xp(true), 15.0);
        assert_eq!(read_xp(false), 5.0);
    }
}

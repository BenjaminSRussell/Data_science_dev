//! Day phase for a time slot (src/js/game/TimeManager.js dayPhaseForSlot).
//! JS passes the slot through Number() first, so a non-numeric slot arrives
//! here as NaN and maps to no phase, as before.

/// Phase name for a time slot index: slots 0-1 morning, 2-3 afternoon,
/// 4 evening, 5 and later night. Non-finite slots have no phase.
pub fn day_phase_for_slot(slot: f64) -> Option<&'static str> {
    if !slot.is_finite() {
        return None;
    }
    if slot <= 1.0 {
        Some("morning")
    } else if slot <= 3.0 {
        Some("afternoon")
    } else if slot == 4.0 {
        Some("evening")
    } else {
        Some("night")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slots_map_to_phases() {
        assert_eq!(day_phase_for_slot(0.0), Some("morning"));
        assert_eq!(day_phase_for_slot(1.0), Some("morning"));
        assert_eq!(day_phase_for_slot(2.0), Some("afternoon"));
        assert_eq!(day_phase_for_slot(3.0), Some("afternoon"));
        assert_eq!(day_phase_for_slot(4.0), Some("evening"));
        assert_eq!(day_phase_for_slot(5.0), Some("night"));
        assert_eq!(day_phase_for_slot(-1.0), Some("morning"));
    }

    #[test]
    fn non_finite_slots_have_no_phase() {
        assert_eq!(day_phase_for_slot(f64::NAN), None);
        assert_eq!(day_phase_for_slot(f64::INFINITY), None);
    }
}

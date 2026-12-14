//! Map look for a time slot (src/js/game/DayNightCycle.js getTimeOfDay). The map
//! themes three looks, folded from the four day phases of `day_phase`. A slot with
//! no phase (non-finite after JS `Number()`) falls back to morning. JS keeps the
//! "no timeManager" check, the `Number()` coercion and the DOM class changes.

use crate::day_phase::day_phase_for_slot;

/// Map look for a phase name: afternoon shows as noon, evening and night as night.
pub fn look_for_phase(phase: &str) -> &'static str {
    match phase {
        "afternoon" => "noon",
        "evening" | "night" => "night",
        _ => "morning",
    }
}

/// Map look for a time slot.
pub fn look_for_slot(slot: f64) -> &'static str {
    look_for_phase(day_phase_for_slot(slot).unwrap_or("morning"))
}

// WASM export, kept here rather than in wasm.rs so parallel ports do not conflict.
use wasm_bindgen::prelude::*;

#[wasm_bindgen(js_name = dayNightLookForSlot)]
pub fn day_night_look_for_slot_js(slot: f64) -> String {
    look_for_slot(slot).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slots_map_to_looks() {
        let looks: Vec<_> = (0..6).map(|s| look_for_slot(f64::from(s))).collect();
        assert_eq!(looks, ["morning", "morning", "noon", "noon", "night", "night"]);
        assert_eq!(look_for_slot(-3.0), "morning");
        assert_eq!(look_for_slot(2.5), "noon");
        assert_eq!(look_for_slot(4.5), "night");
        assert_eq!(look_for_slot(99.0), "night");
    }

    #[test]
    fn non_finite_slot_is_morning() {
        assert_eq!(look_for_slot(f64::NAN), "morning");
        assert_eq!(look_for_slot(f64::INFINITY), "morning");
        assert_eq!(look_for_slot(f64::NEG_INFINITY), "morning");
    }
}

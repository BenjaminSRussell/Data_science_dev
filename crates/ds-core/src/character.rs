//! CharacterStats rules (from src/js/game/CharacterStats.js): the XP curve
//! and level-up loop, ethics clamping and alignment, the derived bonuses, and
//! clamping a starter job's stat values. The stat catalog (names, max levels,
//! effects), the visuals, the training activities and the save-load copy stay
//! in JS.

use crate::js_math;

pub const ALIGNMENT_THRESHOLD: f64 = 30.0;

/// JS getXPForNextLevel(): floor(xpPerLevel * 1.1^level).
pub fn xp_for_next_level(xp_per_level: f64, level: f64) -> f64 {
    (xp_per_level * 1.1f64.powf(level)).floor()
}

/// 'good' above +30, 'evil' below -30, else 'neutral' (non-numbers count as 0).
pub fn alignment(ethics: f64) -> &'static str {
    let e = js_math::or_zero(ethics);
    if e > ALIGNMENT_THRESHOLD {
        "good"
    } else if e < -ALIGNMENT_THRESHOLD {
        "evil"
    } else {
        "neutral"
    }
}

/// Ethics after an amount, clamped to -100..=100.
pub fn modify_ethics(ethics: f64, amount: f64) -> f64 {
    js_math::max(-100.0, js_math::min(100.0, js_math::or_zero(ethics) + amount))
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct XpResult {
    pub xp: f64,
    pub level: f64,
    pub leveled: bool,
    pub levels_gained: f64,
}

/// JS addExperience() after its guards: xp (`|| 0`) plus amount, then level
/// ups while xp covers the next level, stopping at maxLevel with xp pinned to
/// the next level's cost.
pub fn add_experience(xp: f64, level: f64, max_level: f64, xp_per_level: f64, amount: f64) -> XpResult {
    let mut xp = js_math::or_zero(xp) + amount;
    let mut level = level;
    let mut leveled = false;
    let mut levels_gained = 0.0;
    while xp >= xp_for_next_level(xp_per_level, level) {
        if level >= max_level {
            xp = xp_for_next_level(xp_per_level, level);
            break;
        }
        xp -= xp_for_next_level(xp_per_level, level);
        level += 1.0;
        leveled = true;
        levels_gained += 1.0;
    }
    XpResult {
        xp,
        level,
        leveled,
        levels_gained,
    }
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Bonuses {
    pub chart_quality: f64,
    pub task_speed: f64,
    pub client_pay: f64,
    pub bonus_chance: f64,
    pub max_energy: f64,
    pub work_slots: f64,
}

/// JS getTotalBonuses(): derived from the raw stat values (NaN passes through).
pub fn total_bonuses(intelligence: f64, analytics: f64, focus: f64, stamina: f64, charisma: f64, luck: f64) -> Bonuses {
    Bonuses {
        chart_quality: intelligence * 0.5 + analytics * 0.3,
        task_speed: focus * 0.8 + stamina * 0.2,
        client_pay: charisma * 0.5,
        bonus_chance: luck * 1.0,
        max_energy: 100.0 + stamina,
        work_slots: 6.0 + (stamina / 20.0).floor(),
    }
}

/// JS applyStartingStats() clamp: round, then 0..=max. The caller has already
/// checked that the raw value is finite.
pub fn starting_stat(value: f64, max: f64) -> f64 {
    js_math::max(0.0, js_math::min(max, js_math::round(value)))
}

/// JS calculateEffects() per-key value: unlock thresholds stay as they are,
/// per-point rates scale with the stat level (#1722).
pub fn effect_value(value: f64, level: f64, is_threshold: bool) -> f64 {
    if is_threshold { value } else { value * level }
}

/// JS calculateEffects() array rule: an unlock at `threshold` is active once
/// the level reaches it (`level >= threshold`, false for NaN).
pub fn threshold_met(threshold: f64, level: f64) -> bool {
    level >= threshold
}

/// JS train() XP gain: the activity's base gain times 10, scaled by luck
/// (`1 + luck * 0.01`), then floored.
pub fn training_gain(xp_gain: f64, luck: f64) -> f64 {
    (xp_gain * 10.0 * (1.0 + luck * 0.01)).floor()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn xp_curve() {
        assert_eq!(xp_for_next_level(100.0, 0.0), 100.0);
        assert_eq!(xp_for_next_level(100.0, 1.0), 110.0);
    }

    #[test]
    fn alignment_bands() {
        assert_eq!(alignment(31.0), "good");
        assert_eq!(alignment(30.0), "neutral");
        assert_eq!(alignment(-31.0), "evil");
        assert_eq!(alignment(f64::NAN), "neutral");
    }

    #[test]
    fn ethics_clamps() {
        assert_eq!(modify_ethics(95.0, 20.0), 100.0);
        assert_eq!(modify_ethics(f64::NAN, -5.0), -5.0);
    }

    #[test]
    fn level_up_and_cap() {
        let r = add_experience(0.0, 10.0, 100.0, 100.0, 1000.0);
        assert!(r.leveled);
        assert!(r.level > 10.0);
        let capped = add_experience(0.0, 2.0, 2.0, 100.0, 1e6);
        assert_eq!(capped.level, 2.0);
        assert_eq!(capped.xp, xp_for_next_level(100.0, 2.0));
        assert!(!capped.leveled);
    }

    #[test]
    fn bonuses_and_starting_stats() {
        let b = total_bonuses(10.0, 10.0, 10.0, 10.0, 10.0, 10.0);
        assert_eq!(b.work_slots, 6.0);
        assert_eq!(b.max_energy, 110.0);
        assert_eq!(starting_stat(7.5, 100.0), 8.0);
        assert_eq!(starting_stat(-4.0, 100.0), 0.0);
        assert_eq!(starting_stat(500.0, 100.0), 100.0);
    }

    #[test]
    fn effects_and_training_gain() {
        assert_eq!(effect_value(3.0, 5.0, true), 3.0);
        assert_eq!(effect_value(3.0, 5.0, false), 15.0);
        assert!(threshold_met(10.0, 10.0));
        assert!(!threshold_met(10.0, 9.0));
        assert!(!threshold_met(10.0, f64::NAN));
        assert_eq!(training_gain(2.0, 0.0), 20.0);
        assert_eq!(training_gain(2.0, 100.0), 40.0);
        assert_eq!(training_gain(1.0, 33.0), 13.0);
    }
}

//! Narrative clarity rules (src/js/game/NarrativeClaritySystem.js). The story phase for the
//! days played, when the opening chapter shows, the wealth band (motivation and economy
//! state share it), the themes from ethics, reputation and rank, which phase situation
//! applies, the situation notes money, reputation and ethics add, an NPC's relationship
//! tier, which consequence a recommendation weighs and which choice is best on it, and the
//! social state. JS keeps every text, the NPC lookups and the string formatting.
//!
//! All comparisons follow JS: NaN fails every `<` and `>`, so it lands in the last band.

/// Story phase for days played: 0 early (< 30), 1 mid (< 90), 2 late (< 180), 3 endgame.
pub fn phase_for_days(days: f64) -> u32 {
    if days < 30.0 {
        0
    } else if days < 90.0 {
        1
    } else if days < 180.0 {
        2
    } else {
        3
    }
}

/// The early phase reads "Chapter 1" for the first week.
pub fn opening_chapter(days: f64) -> bool {
    days < 7.0
}

/// Wealth band: 0 in debt, 1 under 1,000, 2 under 10,000, 3 under 100,000, 4 above. It is
/// the motivation (survival..legacy) and the economy state (struggling..extremely wealthy).
pub fn wealth_band(money: f64) -> u32 {
    if money < 0.0 {
        0
    } else if money < 1000.0 {
        1
    } else if money < 10_000.0 {
        2
    } else if money < 100_000.0 {
        3
    } else {
        4
    }
}

/// Ethics band for themes and notes: -1 below -30, 1 above 30, 0 between.
pub fn ethics_band(ethics: f64) -> i32 {
    if ethics < -30.0 {
        -1
    } else if ethics > 30.0 {
        1
    } else {
        0
    }
}

/// Extra themes: bit 1 influence (reputation over 1,000), bit 2 leadership (rank 5 up).
pub fn extra_themes(reputation: f64, rank: f64) -> u32 {
    u32::from(reputation > 1000.0) | (u32::from(rank >= 5.0) << 1)
}

/// Which phase situation applies: 0 starting out (< 7 days), 1 foundations (< 30),
/// 2 rising star (< 90), 3 established (< 180), 4 master.
pub fn situation_index(days: f64) -> u32 {
    if days < 7.0 {
        0
    } else if days < 30.0 {
        1
    } else if days < 90.0 {
        2
    } else if days < 180.0 {
        3
    } else {
        4
    }
}

/// Situation notes, as bits in the order JS adds them: 1 in debt, 2 rich (100,000 up),
/// 4 influence (reputation over 1,000), 8 wary (reputation below 0), 16 shortcuts (ethics
/// below -30), 32 the right way (ethics above 30).
pub fn situation_notes(money: f64, reputation: f64, ethics: f64) -> u32 {
    let mut n = 0;
    if money < 0.0 {
        n |= 1;
    } else if money >= 100_000.0 {
        n |= 2;
    }
    if reputation > 1000.0 {
        n |= 4;
    } else if reputation < 0.0 {
        n |= 8;
    }
    match ethics_band(ethics) {
        -1 => n |= 16,
        1 => n |= 32,
        _ => {}
    }
    n
}

/// An NPC's relationship tier: 0 low (< 30), 1 medium (< 70), 2 high.
pub fn relationship_tier(relationship: f64) -> u32 {
    if relationship < 30.0 {
        0
    } else if relationship < 70.0 {
        1
    } else {
        2
    }
}

/// What a recommendation weighs: 0 ethics (integrity theme), 1 money on the path already
/// taken (corruption theme), 2 money for the finances (survival or stability), 3 reputation.
pub fn recommendation_focus(integrity: bool, corruption: bool, hard_up: bool) -> u32 {
    if integrity {
        0
    } else if corruption {
        1
    } else if hard_up {
        2
    } else {
        3
    }
}

/// The best choice on the focus: the first with the highest value, as `reduce` with a
/// strict `>` finds it. Values are `Number(x) || 0` in JS (NaN counts as 0 here too).
/// Empty gives 0; JS never asks with no choices.
pub fn best_choice(values: &[f64]) -> usize {
    let v = |i: usize| crate::js_math::or_zero(values[i]);
    (1..values.len()).fold(0, |best, i| if v(i) > v(best) { i } else { best })
}

/// A close relationship for the social state: over 70.
pub fn close_relationship(relationship: f64) -> bool {
    relationship > 70.0
}

/// Social state from close relationships: 0 building connections, 1 a few close friends
/// (under 3), 2 well connected.
pub fn social_band(close: f64) -> u32 {
    if close == 0.0 {
        0
    } else if close < 3.0 {
        1
    } else {
        2
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn phases_bands_situations() {
        assert_eq!(phase_for_days(29.0), 0);
        assert_eq!(phase_for_days(90.0), 2);
        assert_eq!(phase_for_days(f64::NAN), 3);
        assert!(opening_chapter(6.5) && !opening_chapter(7.0));
        assert_eq!(wealth_band(-1.0), 0);
        assert_eq!(wealth_band(999.0), 1);
        assert_eq!(wealth_band(99_999.0), 3);
        assert_eq!(wealth_band(f64::NAN), 4);
        assert_eq!(ethics_band(-31.0), -1);
        assert_eq!(ethics_band(30.0), 0);
        assert_eq!(extra_themes(1001.0, 5.0), 3);
        assert_eq!(situation_index(179.0), 3);
        assert_eq!(situation_notes(-5.0, -1.0, 50.0), 1 | 8 | 32);
        assert_eq!(situation_notes(100_000.0, 2000.0, -40.0), 2 | 4 | 16);
    }

    #[test]
    fn npcs_and_recommendations() {
        assert_eq!(relationship_tier(29.9), 0);
        assert_eq!(relationship_tier(70.0), 2);
        assert_eq!(recommendation_focus(true, true, true), 0);
        assert_eq!(recommendation_focus(false, false, false), 3);
        assert_eq!(best_choice(&[1.0, 5.0, 5.0, f64::NAN]), 1);
        assert_eq!(best_choice(&[-3.0, f64::NAN]), 1);
        assert!(!close_relationship(70.0));
        assert_eq!(social_band(2.0), 1);
        assert_eq!(social_band(3.0), 2);
    }
}

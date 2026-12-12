//! Weekly newspaper rules (src/js/game/WeeklyNewsSystem.js). Which week it is, which
//! headline and main story run, when a recent decision rewrites the main story, when the
//! world changes (a new office every 4 weeks, a market shift every 2), which office opens,
//! the market update's weekly change, averages and trend, and how the five storylines
//! advance. The headline and story texts, Math.random draws and the stock sort stay in JS.

use crate::js_math;

/// Whole weeks played: floor(total_days / 7). JS passes `Number(totalDays || 0)`.
pub fn week_index(total_days: f64) -> f64 {
    (total_days / 7.0).floor()
}

/// The paper's week number: weeks played plus one.
pub fn week_number(total_days: f64) -> f64 {
    week_index(total_days) + 1.0
}

/// Slot in the 16 headlines (four phases of four, in the JS order). Weeks 1-4 pick their
/// own headline and fall back to the first; later phases cycle. NaN means "undefined" in
/// JS (a fractional week in a cycling phase indexes nothing).
pub fn headline_slot(week: f64) -> f64 {
    if week <= 4.0 {
        let i = week - 1.0;
        return if (0.0..4.0).contains(&i) && i.fract() == 0.0 {
            i
        } else {
            0.0
        };
    }
    let (phase, start) = if week <= 8.0 {
        (1.0, 5.0)
    } else if week <= 12.0 {
        (2.0, 9.0)
    } else {
        (3.0, 13.0)
    };
    let i = (week - start) % 4.0;
    if i.fract() == 0.0 && i >= 0.0 {
        phase * 4.0 + i
    } else {
        f64::NAN
    }
}

/// Main-story index into a band's four stories: (week - 1) % 4, with JS remainder
/// semantics (sign of the dividend, so week 0 gives -1, which indexes nothing in JS).
pub fn story_index(week: f64) -> f64 {
    (week - 1.0) % 4.0
}

/// Whether a decision made in `decision_week` is recent: at most two weeks back.
pub fn decision_recent(current_week: f64, decision_week: f64) -> bool {
    current_week - decision_week <= 2.0
}

/// The main story a band's last recent decision rewrites to: 0 or 1 (its two special
/// stories, in the JS order), or -1 when the decision changes nothing.
pub fn decision_story(band: &str, choice: &str, decision_id: &str) -> i32 {
    match (band, decision_id, choice) {
        ("dark", "criminal_opportunity", "accept") => 0,
        ("dark", "whistleblower", "stay_quiet") => 1,
        ("righteous", "whistleblower", "expose") => 0,
        ("righteous", "first_job_offer", "reject") => 1,
        (b, "first_job_offer", "negotiate") if b != "dark" && b != "righteous" => 0,
        (b, "whistleblower", "internal_report") if b != "dark" && b != "righteous" => 1,
        _ => -1,
    }
}

/// World changes this week: bit 1 a new office (every 4th week), bit 2 a market shift
/// (every 2nd week).
pub fn world_changes(week: f64) -> u32 {
    u32::from(week % 4.0 == 0.0) | (u32::from(week % 2.0 == 0.0) << 1)
}

/// A market shift booms when its draw is over one half.
pub fn market_shift_booms(draw: f64) -> bool {
    draw > 0.5
}

/// A market shift's size: 0.1 to 0.3 from a 0..1 draw.
pub fn market_shift_magnitude(draw: f64) -> f64 {
    0.1 + draw * 0.2
}

/// Which visible office opens: max(0, floor(week / 4) - 1) % count. Count must be > 0.
pub fn new_location_index(week: f64, count: f64) -> f64 {
    js_math::max(0.0, (week / 4.0).floor() - 1.0) % count
}

/// A stock's change over the week: from `base` (the price 7 days back, `Number()`-ed in
/// JS; 0 or NaN falls back to the current price) to `price`. 0 when the base is not
/// positive.
pub fn week_change(price: f64, base: f64) -> f64 {
    let base = if base == 0.0 || base.is_nan() { price } else { base };
    if base > 0.0 { (price - base) / base } else { 0.0 }
}

/// Mean of `values`, summed left to right from 0 as `reduce` does. With `or_zero`, NaN
/// entries count as 0 (`Number(x) || 0`). Empty gives NaN, as 0 / 0 does in JS.
pub fn mean(values: &[f64], or_zero: bool) -> f64 {
    let sum = values
        .iter()
        .fold(0.0, |s, &v| s + if or_zero { js_math::or_zero(v) } else { v });
    sum / values.len() as f64
}

/// The market's trend from the average change: 1 up, -1 down, 0 flat (NaN is flat).
pub fn trend(average: f64) -> i32 {
    if average > 0.0 {
        1
    } else if average < 0.0 {
        -1
    } else {
        0
    }
}

/// How much each storyline advances this week, in DEFAULT_STORYLINES order: tech
/// revolution every 3rd week, market crash 5th, corporate scandal 7th, startup boom 4th,
/// AI regulation 6th.
pub fn storyline_steps(week: f64) -> [f64; 5] {
    [3.0, 5.0, 7.0, 4.0, 6.0].map(|n| if week % n == 0.0 { 1.0 } else { 0.0 })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn weeks_and_headlines() {
        assert_eq!(week_number(0.0), 1.0);
        assert_eq!(week_number(13.0), 2.0);
        assert_eq!(week_index(-1.0), -1.0);
        assert_eq!(headline_slot(1.0), 0.0);
        assert_eq!(headline_slot(4.0), 3.0);
        assert_eq!(headline_slot(0.0), 0.0);
        assert_eq!(headline_slot(-3.0), 0.0);
        assert_eq!(headline_slot(5.0), 4.0);
        assert_eq!(headline_slot(12.0), 11.0);
        assert_eq!(headline_slot(18.0), 13.0);
        assert!(headline_slot(5.5).is_nan());
    }

    #[test]
    fn stories_and_decisions() {
        assert_eq!(story_index(1.0), 0.0);
        assert_eq!(story_index(10.0), 1.0);
        assert_eq!(story_index(0.0), -1.0);
        assert!(decision_recent(5.0, 3.0) && !decision_recent(5.0, 2.0));
        assert_eq!(decision_story("dark", "accept", "criminal_opportunity"), 0);
        assert_eq!(decision_story("righteous", "reject", "first_job_offer"), 1);
        assert_eq!(decision_story("neutral", "internal_report", "whistleblower"), 1);
        assert_eq!(decision_story("dark", "negotiate", "first_job_offer"), -1);
    }

    #[test]
    fn world_market_storylines() {
        assert_eq!(world_changes(8.0), 3);
        assert_eq!(world_changes(6.0), 2);
        assert_eq!(world_changes(5.0), 0);
        assert!(market_shift_booms(0.6) && !market_shift_booms(0.5));
        assert_eq!(market_shift_magnitude(1.0), 0.30000000000000004);
        assert_eq!(new_location_index(4.0, 3.0), 0.0);
        assert_eq!(new_location_index(20.0, 3.0), 1.0);
        assert_eq!(week_change(110.0, 100.0), 0.1);
        assert_eq!(week_change(50.0, f64::NAN), 0.0);
        assert_eq!(week_change(-5.0, 0.0), 0.0);
        assert_eq!(mean(&[1.0, f64::NAN, 2.0], true), 1.0);
        assert!(mean(&[1.0, f64::NAN], false).is_nan());
        assert_eq!(trend(f64::NAN), 0);
        assert_eq!(storyline_steps(12.0), [1.0, 0.0, 0.0, 1.0, 1.0]);
    }
}

//! Game ending rules (src/js/game/GameEndingSystem.js). The marks kept for the ethics and
//! millionaire endings (peak money, and the highest and lowest ethics seen at the top
//! rank), each ending's condition, and the hours shown on the ending screen. JS keeps the
//! check order, the earned-ending groups, the texts, Date.now and the save plumbing.
//!
//! Comparisons follow JS: NaN fails every comparison, and min/max follow Math.min/max.

use crate::js_math;

/// Staff a company needs for the company-owner ending.
pub const COMPANY_STAFF_TARGET: f64 = 5.0;

/// The marks after one check.
#[derive(Debug, Clone, Copy, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Marks {
    pub peak_money: f64,
    pub top_rank_max_ethics: Option<f64>,
    pub top_rank_min_ethics: Option<f64>,
}

/// trackMarks: peak money always (`money` is `Number(money) || 0`, `peak` is
/// `Number(peakMoney) || 0` in JS); at the top rank, a finite ethics widens the range seen.
pub fn track_marks(
    money: f64,
    peak: f64,
    at_top: bool,
    ethics: f64,
    max_ethics: Option<f64>,
    min_ethics: Option<f64>,
) -> Marks {
    let mut marks = Marks {
        peak_money: js_math::max(peak, money),
        top_rank_max_ethics: max_ethics,
        top_rank_min_ethics: min_ethics,
    };
    if at_top && ethics.is_finite() {
        marks.top_rank_max_ethics = Some(max_ethics.map_or(ethics, |m| js_math::max(m, ethics)));
        marks.top_rank_min_ethics = Some(min_ethics.map_or(ethics, |m| js_math::min(m, ethics)));
    }
    marks
}

/// At the top rank: rank index at or past the last rank.
pub fn at_top(rank_index: f64, rank_count: f64) -> bool {
    rank_index >= rank_count - 1.0
}

/// Speedrun: the top rank in under 30 days.
pub fn speedrun(days: f64, top: bool) -> bool {
    days < 30.0 && top
}

/// Early retirement: the top rank in under 50 days.
pub fn early_retirement(days: f64, top: bool) -> bool {
    days < 50.0 && top
}

/// Ethics ending at the top rank: 1 ethical leader (ethics 80 up now, or 80 up at the top
/// while now above -50), 2 ruthless climber (-50 or below at some point at the top), 0 none.
pub fn ethics_ending(top: bool, ethics: f64, max_ethics: Option<f64>, min_ethics: Option<f64>) -> u32 {
    if !top {
        return 0;
    }
    let high = js_math::max(ethics, max_ethics.unwrap_or(f64::NEG_INFINITY));
    let low = js_math::min(ethics, min_ethics.unwrap_or(f64::INFINITY));
    if ethics >= 80.0 || (ethics > -50.0 && high >= 80.0) {
        1
    } else if low <= -50.0 {
        2
    } else {
        0
    }
}

/// Millionaire: a million now or at the peak (both `Number(x) || 0` in JS).
pub fn millionaire(money: f64, peak: f64) -> bool {
    js_math::max(money, peak) >= 1_000_000.0
}

/// Elite district: the end-game map is open and 90 days have passed.
pub fn elite_district(end_game_unlocked: bool, days: f64) -> bool {
    end_game_unlocked && days >= 90.0
}

/// Perfectionist: 100 perfect scores.
pub fn perfectionist(perfect_scores: f64) -> bool {
    perfect_scores >= 100.0
}

/// Company owner: an LLC licence and five staff.
pub fn company_owner(licensed: bool, staff: f64) -> bool {
    licensed && staff >= COMPANY_STAFF_TARGET
}

/// Research master: three breakthrough papers.
pub fn research_master(breakthroughs: f64) -> bool {
    breakthroughs >= 3.0
}

/// Education master: every course completed and every degree acquired.
pub fn education_master(completed: f64, total: f64, all_degrees: bool) -> bool {
    completed >= total && all_degrees
}

/// Hours shown on the ending screen: the real hours played (0 without a start time),
/// capped by 0.2 hours a task when any tasks were done, rounded down.
pub fn ending_hours(elapsed_hours: f64, tasks_completed: f64) -> f64 {
    let estimated = tasks_completed * 0.2;
    (if estimated > 0.0 {
        js_math::min(elapsed_hours, estimated)
    } else {
        elapsed_hours
    })
    .floor()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn marks() {
        let m = track_marks(50.0, 100.0, true, 30.0, None, Some(-10.0));
        assert_eq!(
            m,
            Marks {
                peak_money: 100.0,
                top_rank_max_ethics: Some(30.0),
                top_rank_min_ethics: Some(-10.0)
            }
        );
        let m = track_marks(500.0, 100.0, true, f64::NAN, Some(5.0), None);
        assert_eq!(
            m,
            Marks {
                peak_money: 500.0,
                top_rank_max_ethics: Some(5.0),
                top_rank_min_ethics: None
            }
        );
        assert_eq!(track_marks(1.0, 0.0, false, 90.0, None, None).top_rank_max_ethics, None);
    }

    #[test]
    fn endings() {
        assert!(at_top(4.0, 5.0) && !at_top(f64::NAN, 5.0));
        assert!(speedrun(29.0, true) && !speedrun(30.0, true));
        assert!(early_retirement(49.0, true));
        assert_eq!(ethics_ending(true, 80.0, None, None), 1);
        assert_eq!(ethics_ending(true, 0.0, Some(85.0), None), 1);
        assert_eq!(ethics_ending(true, -60.0, Some(85.0), None), 2);
        assert_eq!(ethics_ending(true, 0.0, Some(10.0), Some(-50.0)), 2);
        assert_eq!(ethics_ending(false, 99.0, None, None), 0);
        assert_eq!(ethics_ending(true, f64::NAN, Some(90.0), Some(-90.0)), 0);
        assert!(millionaire(10.0, 1_000_000.0));
        assert!(elite_district(true, 90.0) && !elite_district(false, 99.0));
        assert!(company_owner(true, 5.0) && !company_owner(true, 4.0));
        assert!(education_master(3.0, 3.0, true) && !education_master(2.0, 3.0, true));
        assert_eq!(ending_hours(10.7, 0.0), 10.0);
        assert_eq!(ending_hours(10.7, 20.0), 4.0);
    }
}

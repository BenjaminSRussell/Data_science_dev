//! TimeManager rules (from src/js/game/TimeManager.js): the calendar step
//! (day, weekday, month, year, total days, the daily energy refill, and which
//! boundaries were crossed), the energy rules (use, restore, drain, check),
//! whether an action fits the day, and loading a save with every field
//! clamped to its range. The JS class keeps the slot loop, sleep, the event
//! objects and the date strings.

use crate::js_math;

pub const SLOTS_PER_DAY: f64 = 6.0;
pub const DAYS_PER_MONTH: f64 = 30.0;
pub const MONTHS_PER_YEAR: f64 = 12.0;
pub const DAYS_PER_WEEK: f64 = 7.0;
pub const MAX_SAFE_INTEGER: f64 = 9007199254740991.0;

/// The fields the calendar and energy rules read and write.
#[derive(Debug, Clone, PartialEq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Calendar {
    pub time_slot: f64,
    pub day: f64,
    pub day_of_week: f64,
    pub month: f64,
    pub year: f64,
    pub total_days: f64,
    pub energy: f64,
    pub max_energy: f64,
}

/// One day advance: the new calendar, which boundaries were crossed, and the
/// week number when the new day is a Monday (`None` otherwise).
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DayStep {
    pub calendar: Calendar,
    pub month_rolled: bool,
    pub year_rolled: bool,
    pub new_week: Option<f64>,
}

/// JS advanceDay(): day++, weekday +1 mod 7, totalDays++, energy +50 capped
/// at max, and a month (and maybe year) roll past day 30.
pub fn advance_day(c: &Calendar) -> DayStep {
    let mut out = c.clone();
    let mut month_rolled = false;
    let mut year_rolled = false;
    out.day += 1.0;
    out.day_of_week = (out.day_of_week + 1.0) % DAYS_PER_WEEK;
    out.total_days += 1.0;
    out.energy = js_math::min(out.max_energy, out.energy + 50.0);
    if out.day > DAYS_PER_MONTH {
        out.day = 1.0;
        month_rolled = true;
        out.month += 1.0;
        if out.month >= MONTHS_PER_YEAR {
            out.month = 0.0;
            out.year += 1.0;
            year_rolled = true;
        }
    }
    let new_week = if out.day_of_week == 0.0 {
        Some((out.total_days / DAYS_PER_WEEK).floor())
    } else {
        None
    };
    DayStep {
        calendar: out,
        month_rolled,
        year_rolled,
        new_week,
    }
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EnergyUse {
    /// "invalid" (non-finite amount), "short" (not enough energy) or "ok".
    pub status: String,
    pub energy: f64,
}

/// JS useEnergy(): a negative amount restores energy (capped at max); a
/// positive one spends it when there is enough.
pub fn use_energy(energy: f64, max_energy: f64, amount: f64) -> EnergyUse {
    if !amount.is_finite() {
        return EnergyUse {
            status: "invalid".into(),
            energy,
        };
    }
    if amount < 0.0 {
        let e = restore_energy(energy, max_energy, -amount);
        return EnergyUse {
            status: "ok".into(),
            energy: e,
        };
    }
    if energy < amount {
        return EnergyUse {
            status: "short".into(),
            energy,
        };
    }
    EnergyUse {
        status: "ok".into(),
        energy: energy - amount,
    }
}

/// JS restoreEnergy(): gain = max(0, amount || 0), energy capped at max, floored at 0.
pub fn restore_energy(energy: f64, max_energy: f64, amount: f64) -> f64 {
    let gain = js_math::max(0.0, js_math::or_zero(amount));
    js_math::max(0.0, js_math::min(max_energy, energy + gain))
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Drain {
    pub energy: f64,
    pub lost: f64,
}

/// JS drainEnergy(): always applies, floored at 0; reports what was lost.
pub fn drain_energy(energy: f64, amount: f64) -> Drain {
    let loss = js_math::max(0.0, js_math::or_zero(amount));
    let after = js_math::max(0.0, energy - loss);
    Drain {
        energy: after,
        lost: energy - after,
    }
}

/// JS hasEnergy(): energy >= (amount || 0).
pub fn has_energy(energy: f64, amount: f64) -> bool {
    energy >= js_math::or_zero(amount)
}

/// JS canPerformAction(): "ok", "time" (same-day activity longer than the
/// remaining slots) or "energy". Comparisons follow the JS operators, so NaN
/// fails them as undefined does.
pub fn action_status(remaining_slots: f64, time_slots: f64, energy: f64, energy_cost: f64) -> String {
    if time_slots <= SLOTS_PER_DAY && remaining_slots < time_slots {
        return "time".into();
    }
    if energy_cost > 0.0 && energy < energy_cost {
        return "energy".into();
    }
    "ok".into()
}

/// Save fields as numbers (`Number(v)`, NaN when missing or unparseable).
#[derive(Debug, Clone, PartialEq, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LoadInput {
    pub time_slot: f64,
    pub day: f64,
    pub day_of_week: f64,
    pub month: f64,
    pub year: f64,
    pub total_days: f64,
    pub max_energy: f64,
    pub energy: f64,
}

/// JS fromJSON(): every field clamped to a whole number in range (fallback on
/// non-finite); energy clamped to 0..maxEnergy, or full when not finite.
pub fn load(input: &LoadInput) -> Calendar {
    fn int(v: f64, min: f64, max: f64, fallback: f64) -> f64 {
        if !v.is_finite() {
            return fallback;
        }
        js_math::min(max, js_math::max(min, v.floor()))
    }
    let max_energy = int(input.max_energy, 1.0, MAX_SAFE_INTEGER, 100.0);
    let energy = if input.energy.is_finite() {
        js_math::min(max_energy, js_math::max(0.0, input.energy))
    } else {
        max_energy
    };
    Calendar {
        time_slot: int(input.time_slot, 0.0, SLOTS_PER_DAY - 1.0, 0.0),
        day: int(input.day, 1.0, DAYS_PER_MONTH, 1.0),
        day_of_week: int(input.day_of_week, 0.0, DAYS_PER_WEEK - 1.0, 0.0),
        month: int(input.month, 0.0, MONTHS_PER_YEAR - 1.0, 0.0),
        year: int(input.year, 1.0, MAX_SAFE_INTEGER, 1.0),
        total_days: int(input.total_days, 1.0, MAX_SAFE_INTEGER, 1.0),
        energy,
        max_energy,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn cal() -> Calendar {
        Calendar {
            time_slot: 0.0,
            day: 1.0,
            day_of_week: 0.0,
            month: 0.0,
            year: 1.0,
            total_days: 1.0,
            energy: 100.0,
            max_energy: 100.0,
        }
    }

    #[test]
    fn day_rolls_and_refills() {
        let mut c = cal();
        c.energy = 20.0;
        let s = advance_day(&c);
        assert_eq!(s.calendar.day, 2.0);
        assert_eq!(s.calendar.energy, 70.0);
        assert_eq!(s.new_week, None);
        let mut m = cal();
        m.day = 30.0;
        m.day_of_week = 6.0; // Sunday, so the next day is Monday
        let s = advance_day(&m);
        assert!(s.month_rolled && !s.year_rolled);
        assert_eq!((s.calendar.day, s.calendar.month), (1.0, 1.0));
        assert_eq!(s.new_week, Some(0.0)); // Monday, totalDays 2 -> floor(2/7)=0
    }

    #[test]
    fn year_rolls_after_december() {
        let mut c = cal();
        c.day = 30.0;
        c.month = 11.0;
        let s = advance_day(&c);
        assert!(s.month_rolled && s.year_rolled);
        assert_eq!((s.calendar.month, s.calendar.year), (0.0, 2.0));
    }

    #[test]
    fn energy_rules() {
        assert_eq!(
            use_energy(50.0, 100.0, 30.0),
            EnergyUse {
                status: "ok".into(),
                energy: 20.0
            }
        );
        assert_eq!(use_energy(10.0, 100.0, 30.0).status, "short");
        assert_eq!(use_energy(10.0, 100.0, f64::NAN).status, "invalid");
        assert_eq!(use_energy(95.0, 100.0, -10.0).energy, 100.0);
        assert_eq!(restore_energy(10.0, 100.0, f64::NAN), 10.0);
        let d = drain_energy(5.0, 9.0);
        assert_eq!((d.energy, d.lost), (0.0, 5.0));
        assert!(has_energy(10.0, 10.0));
        assert!(has_energy(10.0, f64::NAN));
    }

    #[test]
    fn action_checks() {
        assert_eq!(action_status(2.0, 3.0, 100.0, 0.0), "time");
        assert_eq!(action_status(2.0, 9.0, 100.0, 0.0), "ok"); // multi-day
        assert_eq!(action_status(6.0, 1.0, 5.0, 10.0), "energy");
    }

    #[test]
    fn load_clamps() {
        let c = load(&LoadInput {
            time_slot: 99.0,
            day: 0.0,
            day_of_week: f64::NAN,
            month: 3.7,
            year: -2.0,
            total_days: 0.0,
            max_energy: 0.0,
            energy: 500.0,
        });
        assert_eq!(c.time_slot, 5.0);
        assert_eq!(c.day, 1.0);
        assert_eq!(c.day_of_week, 0.0);
        assert_eq!(c.month, 3.0);
        assert_eq!(c.year, 1.0);
        assert_eq!(c.max_energy, 1.0);
        assert_eq!(c.energy, 1.0);
    }
}

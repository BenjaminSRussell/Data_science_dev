//! CrimeSystem rules (from src/js/game/CrimeSystem.js): crime risk and rolls,
//! heat, investigations, arrests and the rathole/fabricate payouts. The JS
//! class keeps the side effects on other systems (stock market, money,
//! ethics) and the messages, in the original order.
//!
//! State goes in whole and comes back as a patch holding only the fields a
//! rule wrote, so untouched fields keep their stored values exactly.

use crate::js_math;

#[derive(Clone, Copy, Debug)]
pub struct State {
    pub heat: f64,
    pub crimes: f64,
    /// Truthiness of `isUnderInvestigation`.
    pub under: bool,
    pub days: f64,
}

#[derive(Default, Debug, PartialEq)]
pub struct Patch {
    pub heat: Option<f64>,
    pub crimes: Option<f64>,
    pub under: Option<bool>,
    pub days: Option<f64>,
}

/// Running state plus the fields written so far.
pub struct Work {
    pub s: State,
    pub p: Patch,
}

impl Work {
    pub fn new(s: State) -> Self {
        Work { s, p: Patch::default() }
    }
    fn heat(&mut self, v: f64) {
        self.s.heat = v;
        self.p.heat = Some(v);
    }
    fn under(&mut self, v: bool) {
        self.s.under = v;
        self.p.under = Some(v);
    }
    fn days(&mut self, v: f64) {
        self.s.days = v;
        self.p.days = Some(v);
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Kind {
    PumpDump,
    InsiderTrading,
    Rathole,
    FabricateData,
}

pub struct Spec {
    pub base_risk: f64,
    /// Lowest effective risk luck and focus can bring it to.
    pub floor: f64,
    pub heat_gain: f64,
    pub ethics_loss: f64,
}

impl Kind {
    pub fn parse(s: &str) -> Option<Kind> {
        match s {
            "pump_dump" => Some(Kind::PumpDump),
            "insider_trading" => Some(Kind::InsiderTrading),
            "rathole" => Some(Kind::Rathole),
            "fabricate_data" => Some(Kind::FabricateData),
            _ => None,
        }
    }

    pub fn spec(self) -> Spec {
        let (base_risk, floor, heat_gain, ethics_loss) = match self {
            Kind::PumpDump => (30.0, 5.0, 20.0, -15.0),
            Kind::InsiderTrading => (40.0, 10.0, 25.0, -20.0),
            Kind::Rathole => (20.0, 5.0, 10.0, -10.0),
            Kind::FabricateData => (50.0, 15.0, 30.0, -30.0),
        };
        Spec {
            base_risk,
            floor,
            heat_gain,
            ethics_loss,
        }
    }
}

/// Fabricated results pay this much money and reputation.
pub const FABRICATE_MONEY: f64 = 5000.0;
pub const FABRICATE_REPUTATION: f64 = 100.0;
/// Rathole saves this share of the hidden amount.
pub const RATHOLE_SAVING: f64 = 0.2;

/// Extra risk from a criminal record and an open investigation.
pub fn situational_risk(crimes: f64, under: bool) -> f64 {
    js_math::min(20.0, crimes * 2.0) + if under { 10.0 } else { 0.0 }
}

/// `commitCrime`'s risk before luck and focus.
pub fn risk(kind: Kind, s: &State) -> f64 {
    kind.spec().base_risk + s.heat / 2.0 + situational_risk(s.crimes, s.under)
}

/// One roll against the effective risk; true when the crime fails.
pub fn roll_fails(kind: Kind, risk: f64, luck: f64, focus: f64, rng: &mut impl FnMut() -> f64) -> bool {
    let roll = rng() * 100.0;
    let effective = js_math::max(kind.spec().floor, risk - luck * 0.2 - focus * 0.1);
    roll < effective
}

pub fn trigger_investigation(w: &mut Work) {
    if w.s.under {
        return;
    }
    w.under(true);
    w.days(0.0);
}

pub fn record_arrest(w: &mut Work) {
    w.under(false);
    w.days(0.0);
}

/// `addHeat`: above 80 heat every addition risks a 30% investigation roll.
pub fn add_heat(w: &mut Work, amount: f64, rng: &mut impl FnMut() -> f64) {
    w.heat(js_math::min(100.0, w.s.heat + amount));
    heat_events(w, rng);
}

/// `processHeatEvents`: above 80 heat, a 30% chance of an investigation.
pub fn heat_events(w: &mut Work, rng: &mut impl FnMut() -> f64) {
    if w.s.heat > 80.0 && rng() < 0.3 {
        trigger_investigation(w);
    }
}

pub fn decay_heat(w: &mut Work) {
    w.heat(js_math::max(0.0, w.s.heat - 5.0));
}

#[derive(Debug, PartialEq)]
pub enum Day {
    Quiet,
    Arrested,
    Cleared,
}

/// Daily tick: heat cools; an open investigation escalates or is dropped.
pub fn process_day(w: &mut Work) -> Day {
    decay_heat(w);
    if !w.s.under {
        return Day::Quiet;
    }
    w.days(w.s.days + 1.0);
    if w.s.heat >= 80.0 && w.s.days >= 3.0 {
        record_arrest(w);
        return Day::Arrested;
    }
    if w.s.days >= 7.0 {
        w.under(false);
        w.days(0.0);
        return Day::Cleared;
    }
    Day::Quiet
}

pub enum Outcome {
    Success,
    Failed {
        caught: bool,
    },
    /// Rejected before any roll (bad rathole amount): no heat.
    Invalid,
}

/// Heat, record and arrest after an attempt. Returns the heat gained.
pub fn after_crime(w: &mut Work, kind: Kind, outcome: Outcome, rng: &mut impl FnMut() -> f64) -> Option<f64> {
    let gain = kind.spec().heat_gain;
    match outcome {
        Outcome::Success => {
            add_heat(w, gain, rng);
            let crimes = w.s.crimes + 1.0;
            w.s.crimes = crimes;
            w.p.crimes = Some(crimes);
            Some(gain)
        }
        Outcome::Failed { caught } => {
            // Being investigated adds the crime's full heat, getting caught doubles it
            let fail = if caught { gain * 2.0 } else { gain };
            add_heat(w, fail, rng);
            if caught {
                record_arrest(w);
            }
            Some(fail)
        }
        Outcome::Invalid => None,
    }
}

#[derive(Debug, PartialEq)]
pub enum RatholeError {
    InvalidAmount,
    InsufficientFunds,
}

/// Rathole checks; the hidden amount is deducted up front. Returns the money after.
pub fn rathole_hide(amount: f64, money: f64) -> Result<f64, RatholeError> {
    // `!(amount > 0)` in JS: NaN is invalid too
    if amount.is_nan() || amount <= 0.0 {
        return Err(RatholeError::InvalidAmount);
    }
    if money < amount {
        return Err(RatholeError::InsufficientFunds);
    }
    Ok(money - amount)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn st(heat: f64, crimes: f64, under: bool, days: f64) -> State {
        State {
            heat,
            crimes,
            under,
            days,
        }
    }

    #[test]
    fn risk_and_rolls() {
        assert_eq!(situational_risk(3.0, false), 6.0);
        assert_eq!(situational_risk(30.0, true), 30.0);
        assert_eq!(risk(Kind::PumpDump, &st(40.0, 1.0, true, 0.0)), 30.0 + 20.0 + 12.0);
        // Floors: max luck and focus can't push fabricate below 15
        assert!(roll_fails(Kind::FabricateData, 0.0, 50.0, 100.0, &mut || 0.1499));
        assert!(!roll_fails(Kind::FabricateData, 0.0, 50.0, 100.0, &mut || 0.15));
        assert_eq!(Kind::parse("rathole"), Some(Kind::Rathole));
        assert_eq!(Kind::parse("arson"), None);
    }

    #[test]
    fn heat_and_investigations() {
        let mut w = Work::new(st(70.0, 0.0, false, 4.0));
        add_heat(&mut w, 20.0, &mut || 0.29);
        assert_eq!((w.s.heat, w.s.under, w.s.days), (90.0, true, 0.0));
        let mut w = Work::new(st(95.0, 0.0, false, 0.0));
        add_heat(&mut w, 20.0, &mut || 0.3);
        assert_eq!(
            w.p,
            Patch {
                heat: Some(100.0),
                ..Patch::default()
            }
        );

        let mut w = Work::new(st(90.0, 0.0, true, 1.0));
        assert_eq!(process_day(&mut w), Day::Quiet);
        assert_eq!(process_day(&mut w), Day::Arrested);
        assert_eq!((w.s.under, w.s.days, w.s.heat), (false, 0.0, 80.0));

        let mut w = Work::new(st(10.0, 0.0, true, 5.0));
        assert_eq!(process_day(&mut w), Day::Quiet);
        assert_eq!(process_day(&mut w), Day::Cleared);
        assert_eq!(w.s.heat, 0.0);
    }

    #[test]
    fn outcomes() {
        let mut w = Work::new(st(0.0, 2.0, false, 0.0));
        assert_eq!(
            after_crime(
                &mut w,
                Kind::FabricateData,
                Outcome::Failed { caught: true },
                &mut || 1.0
            ),
            Some(60.0)
        );
        assert_eq!((w.s.heat, w.s.under, w.p.crimes), (60.0, false, None));
        assert_eq!(
            after_crime(&mut w, Kind::Rathole, Outcome::Success, &mut || 1.0),
            Some(10.0)
        );
        assert_eq!(w.p.crimes, Some(3.0));
        assert_eq!(
            after_crime(&mut w, Kind::Rathole, Outcome::Invalid, &mut || panic!()),
            None
        );
        assert_eq!(rathole_hide(0.0, 10.0), Err(RatholeError::InvalidAmount));
        assert_eq!(rathole_hide(f64::NAN, 10.0), Err(RatholeError::InvalidAmount));
        assert_eq!(rathole_hide(11.0, 10.0), Err(RatholeError::InsufficientFunds));
        assert_eq!(rathole_hide(10.0, 10.0), Ok(0.0));
    }
}

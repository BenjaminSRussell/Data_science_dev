//! LegalSystem rules (from src/js/game/LegalSystem.js): license and lawyer
//! catalogs, purchase checks, the weekly audit tick and legal-issue severity.
//! The JS shell keeps the object plumbing (the license map, the issue log,
//! save/load) and coerces game-state values with `Number(...)` before calling.

use crate::js_math;

pub struct License {
    pub id: &'static str,
    pub name: &'static str,
    pub cost: f64,
}

pub struct LawyerTier {
    pub id: &'static str,
    pub name: &'static str,
    pub cost: f64,
    pub reduction: f64,
}

pub const LICENSES: [License; 5] = [
    License {
        id: "drivers_license",
        name: "Driver's License",
        cost: 200.0,
    },
    License {
        id: "llc_registration",
        name: "LLC Registration",
        cost: 500.0,
    },
    License {
        id: "business_license",
        name: "Business License",
        cost: 2000.0,
    },
    License {
        id: "series_7",
        name: "Series 7 License",
        cost: 1500.0,
    },
    License {
        id: "series_63",
        name: "Series 63 License",
        cost: 1000.0,
    },
];

/// Cheapest first; the index is the tier's rank.
pub const LAWYER_TIERS: [LawyerTier; 3] = [
    LawyerTier {
        id: "cheap",
        name: "Budget Lawyer",
        cost: 500.0,
        reduction: 0.2,
    },
    LawyerTier {
        id: "average",
        name: "Solid Lawyer",
        cost: 2500.0,
        reduction: 0.4,
    },
    LawyerTier {
        id: "expensive",
        name: "Top-Tier Lawyer",
        cost: 10000.0,
        reduction: 0.6,
    },
];

fn tier_rank(tier: Option<&str>) -> Option<usize> {
    tier.and_then(|t| LAWYER_TIERS.iter().position(|l| l.id == t))
}

/// How much a retained lawyer cuts fines and sentences (0 without one).
pub fn lawyer_reduction(tier: Option<&str>) -> f64 {
    tier_rank(tier).map_or(0.0, |r| LAWYER_TIERS[r].reduction)
}

#[derive(Debug, PartialEq)]
pub enum AcquireError {
    Unknown,
    AlreadyOwned,
    InsufficientFunds,
}

/// `acquireLicense`: `cost` is None for an unknown license. Returns the new money.
pub fn acquire_license(cost: Option<f64>, owned: bool, money: f64) -> Result<f64, AcquireError> {
    let cost = cost.ok_or(AcquireError::Unknown)?;
    if owned {
        return Err(AcquireError::AlreadyOwned);
    }
    if money < cost {
        return Err(AcquireError::InsufficientFunds);
    }
    Ok(money - cost)
}

#[derive(Debug, PartialEq)]
pub enum HireError {
    UnknownTier,
    AlreadyRetained,
    CannotAfford,
}

/// `hireLawyer`: returns the retainer cost to pay.
pub fn hire_lawyer(tier: Option<&str>, current: Option<&str>, money: f64) -> Result<f64, HireError> {
    let rank = tier_rank(tier).ok_or(HireError::UnknownTier)?;
    // Re-buying the same (or a worse) retainer would just burn money
    if tier_rank(current).is_some_and(|c| c >= rank) {
        return Err(HireError::AlreadyRetained);
    }
    let cost = LAWYER_TIERS[rank].cost;
    if money < cost {
        return Err(HireError::CannotAfford);
    }
    Ok(cost)
}

#[derive(Debug, PartialEq)]
pub struct Week {
    pub audited: bool,
    pub fine: f64,
    /// What `processWeek` returns as `legalTrouble`.
    pub legal_trouble: f64,
    /// The new stored trouble; None when the tick leaves it untouched.
    pub stored_trouble: Option<f64>,
    /// The new money; None when it is untouched.
    pub money: Option<f64>,
}

/// `processWeek`: `trouble` and `money` are `Number(...)` of the stored values.
/// The rng is only drawn when there is trouble.
pub fn process_week(trouble: f64, money: f64, lawyer: Option<&str>, rng: &mut impl FnMut() -> f64) -> Week {
    let trouble = js_math::or_zero(trouble);
    if trouble <= 0.0 {
        return Week {
            audited: false,
            fine: 0.0,
            legal_trouble: 0.0,
            stored_trouble: None,
            money: None,
        };
    }
    let reduction = lawyer_reduction(lawyer);
    // Up to a 50% weekly audit chance at maximum trouble
    if rng() < trouble / 200.0 {
        let full_fine = js_math::round(trouble * 100.0 * (1.0 - reduction));
        let wallet = js_math::or_zero(money);
        let fine = js_math::max(0.0, js_math::min(full_fine, wallet.floor()));
        let left = (trouble / 2.0).floor();
        return Week {
            audited: true,
            fine,
            legal_trouble: left,
            stored_trouble: Some(left),
            money: Some(wallet - fine),
        };
    }
    // A lawyer makes trouble go away faster
    let left = js_math::max(0.0, trouble - (5.0 + js_math::round(reduction * 10.0)));
    Week {
        audited: false,
        fine: 0.0,
        legal_trouble: left,
        stored_trouble: Some(left),
        money: None,
    }
}

#[derive(Debug, PartialEq)]
pub struct Issue {
    pub severity: f64,
    pub legal_trouble: f64,
    /// Regulator heat to add (`Math.ceil(severity / 2)`).
    pub heat: f64,
}

/// `addLegalIssue`: `severity` is `Number(issue.severity)`, `trouble` the
/// numeric stored trouble (`|| 0` applied here).
pub fn legal_issue(severity: f64, trouble: f64) -> Issue {
    let severity = js_math::max(0.0, js_math::or_zero(severity));
    Issue {
        severity,
        legal_trouble: js_math::min(100.0, js_math::or_zero(trouble) + severity),
        heat: (severity / 2.0).ceil(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn licenses_and_lawyers() {
        assert_eq!(acquire_license(None, false, 1e6), Err(AcquireError::Unknown));
        assert_eq!(acquire_license(Some(200.0), true, 1e6), Err(AcquireError::AlreadyOwned));
        assert_eq!(
            acquire_license(Some(200.0), false, 199.0),
            Err(AcquireError::InsufficientFunds)
        );
        assert_eq!(acquire_license(Some(200.0), false, 200.0), Ok(0.0));
        // NaN money (undefined in JS) is never "less than", like the original
        assert!(acquire_license(Some(200.0), false, f64::NAN).unwrap().is_nan());

        assert_eq!(hire_lawyer(Some("chep"), None, 1e6), Err(HireError::UnknownTier));
        assert_eq!(
            hire_lawyer(Some("cheap"), Some("average"), 1e6),
            Err(HireError::AlreadyRetained)
        );
        assert_eq!(
            hire_lawyer(Some("average"), Some("average"), 1e6),
            Err(HireError::AlreadyRetained)
        );
        assert_eq!(
            hire_lawyer(Some("expensive"), Some("cheap"), 9999.0),
            Err(HireError::CannotAfford)
        );
        assert_eq!(hire_lawyer(Some("expensive"), Some("bogus"), 10000.0), Ok(10000.0));
        assert_eq!(lawyer_reduction(Some("average")), 0.4);
        assert_eq!(lawyer_reduction(None), 0.0);
    }

    #[test]
    fn weekly_tick() {
        let mut never = || 0.99;
        let mut always = || 0.0;
        let w = process_week(0.0, 100.0, None, &mut || panic!("no draw without trouble"));
        assert_eq!(w.stored_trouble, None);
        let w = process_week(40.0, 100.0, Some("expensive"), &mut never);
        assert_eq!((w.audited, w.legal_trouble), (false, 29.0));
        let w = process_week(3.0, 100.0, None, &mut never);
        assert_eq!(w.legal_trouble, 0.0);
        // Fine capped by the floored wallet
        let w = process_week(41.0, 1234.9, None, &mut always);
        assert_eq!(
            (w.fine, w.legal_trouble, w.money),
            (1234.0, 20.0, Some(1234.9 - 1234.0))
        );
        let w = process_week(50.0, 1e6, Some("cheap"), &mut always);
        assert_eq!(w.fine, 4000.0);
    }

    #[test]
    fn issues() {
        assert_eq!(
            legal_issue(f64::NAN, 0.0),
            Issue {
                severity: 0.0,
                legal_trouble: 0.0,
                heat: 0.0
            }
        );
        assert_eq!(
            legal_issue(7.0, 98.0),
            Issue {
                severity: 7.0,
                legal_trouble: 100.0,
                heat: 4.0
            }
        );
        assert_eq!(legal_issue(-3.0, f64::NAN).legal_trouble, 0.0);
    }
}

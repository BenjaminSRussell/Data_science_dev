//! Housing rules (from src/js/game/Housing.js): the home ladder, buying the
//! next home and weekly rent. The JS shell keeps the labels (they use
//! `toLocaleString`) and writes the results into the game state. Callers pass
//! game-state values as `Number(...)`; `|| 0` is applied here.

use crate::js_math;

pub struct Tier {
    pub id: &'static str,
    pub name: &'static str,
    pub price: f64,
    pub weekly_rent: f64,
}

pub const LADDER: [Tier; 4] = [
    Tier {
        id: "apartment",
        name: "Studio Apartment",
        price: 0.0,
        weekly_rent: 0.0,
    },
    Tier {
        id: "condo",
        name: "Condo",
        price: 50000.0,
        weekly_rent: 250.0,
    },
    Tier {
        id: "house",
        name: "House",
        price: 200000.0,
        weekly_rent: 800.0,
    },
    Tier {
        id: "mansion",
        name: "Mansion",
        price: 1000000.0,
        weekly_rent: 2500.0,
    },
];

/// Index of a known level, None for anything else.
pub fn level_index(level: Option<&str>) -> Option<usize> {
    level.and_then(|l| LADDER.iter().position(|t| t.id == l))
}

/// `housingTier`: unknown levels count as the starter apartment.
pub fn tier_index(level: Option<&str>) -> usize {
    level_index(level).unwrap_or(0)
}

/// `nextHousingTier`
pub fn next_index(level: Option<&str>) -> Option<usize> {
    let i = tier_index(level) + 1;
    (i < LADDER.len()).then_some(i)
}

#[derive(Debug, PartialEq)]
pub enum BuyError {
    Maxed,
    /// Index of the home that could not be afforded.
    Funds(usize),
}

#[derive(Debug, PartialEq)]
pub struct Bought {
    pub index: usize,
    pub money: f64,
    pub total_spent: f64,
}

/// `buyNextHome` (the closed-office check stays in JS).
pub fn buy_next(level: Option<&str>, money: f64, total_spent: f64) -> Result<Bought, BuyError> {
    let index = next_index(level).ok_or(BuyError::Maxed)?;
    let price = LADDER[index].price;
    let money = js_math::or_zero(money);
    if money < price {
        return Err(BuyError::Funds(index));
    }
    Ok(Bought {
        index,
        money: money - price,
        total_spent: js_math::or_zero(total_spent) + price,
    })
}

#[derive(Debug, PartialEq)]
pub enum RentError {
    NoRent,
    AlreadyCollected,
}

#[derive(Debug, PartialEq)]
pub struct Rent {
    pub index: usize,
    pub week: f64,
    pub amount: f64,
    pub money: f64,
    pub total_earned: f64,
    pub weekly_income: f64,
}

pub struct Wallet {
    pub money: f64,
    pub total_earned: f64,
    pub weekly_income: f64,
}

/// `collectHousingRent`: `day` is `Number(totalDays)`, `last_week` the stored
/// week when it is a number (`===` never matches anything else).
pub fn collect_rent(level: Option<&str>, day: f64, last_week: Option<f64>, w: Wallet) -> Result<Rent, RentError> {
    let index = tier_index(level);
    let amount = LADDER[index].weekly_rent;
    if amount == 0.0 {
        return Err(RentError::NoRent);
    }
    let week = if day.is_finite() { (day / 7.0).floor() } else { 0.0 };
    if last_week == Some(week) {
        return Err(RentError::AlreadyCollected);
    }
    Ok(Rent {
        index,
        week,
        amount,
        money: js_math::or_zero(w.money) + amount,
        total_earned: js_math::or_zero(w.total_earned) + amount,
        weekly_income: js_math::or_zero(w.weekly_income) + amount,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ladder() {
        assert_eq!(tier_index(Some("house")), 2);
        assert_eq!(tier_index(Some("castle")), 0);
        assert_eq!(next_index(None), Some(1));
        assert_eq!(next_index(Some("mansion")), None);
    }

    #[test]
    fn buying() {
        assert_eq!(buy_next(Some("mansion"), 1e9, 0.0), Err(BuyError::Maxed));
        assert_eq!(buy_next(Some("condo"), 199999.0, 0.0), Err(BuyError::Funds(2)));
        assert_eq!(
            buy_next(None, f64::NAN, f64::NAN),
            Err(BuyError::Funds(1)) // NaN money counts as 0
        );
        assert_eq!(
            buy_next(Some("condo"), 250000.0, 50000.0),
            Ok(Bought {
                index: 2,
                money: 50000.0,
                total_spent: 250000.0
            })
        );
    }

    #[test]
    fn rent() {
        let w = || Wallet {
            money: 10.0,
            total_earned: f64::NAN,
            weekly_income: 5.0,
        };
        assert_eq!(collect_rent(Some("apartment"), 14.0, None, w()), Err(RentError::NoRent));
        assert_eq!(
            collect_rent(Some("condo"), 20.0, Some(2.0), w()),
            Err(RentError::AlreadyCollected)
        );
        assert_eq!(
            collect_rent(Some("condo"), f64::NAN, Some(-0.0), w()),
            Err(RentError::AlreadyCollected)
        );
        let r = collect_rent(Some("house"), 21.0, Some(2.0), w()).unwrap();
        assert_eq!(
            (r.week, r.amount, r.money, r.total_earned, r.weekly_income),
            (3.0, 800.0, 810.0, 800.0, 805.0)
        );
    }
}

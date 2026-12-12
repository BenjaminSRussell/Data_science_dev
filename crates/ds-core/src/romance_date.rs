//! Date gate (src/js/game/RomanceSystem.js goOnDate). A date needs the cash
//! for it and, when the time manager has a numeric energy, enough energy.
//! Money is checked first, as before. JS passes the numbers and decides the
//! messages and the state writes.

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GateInput {
    /// Player's money, already coerced with Number()
    pub money: f64,
    /// Price of the date type
    pub cost: f64,
    /// Time manager energy when it is a number; None otherwise
    pub energy: Option<f64>,
    /// Energy the date type uses
    pub energy_cost: f64,
}

#[derive(Debug, Clone, Copy, PartialEq, serde::Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Gate {
    Ok,
    CannotAfford,
    TooTired,
}

/// Whether the date can go ahead, and if not, which check stopped it.
pub fn gate(input: &GateInput) -> Gate {
    if input.money < input.cost {
        return Gate::CannotAfford;
    }
    if input.energy.is_some_and(|energy| energy < input.energy_cost) {
        return Gate::TooTired;
    }
    Gate::Ok
}

#[cfg(test)]
mod tests {
    use super::*;

    fn run(money: f64, cost: f64, energy: Option<f64>, energy_cost: f64) -> Gate {
        gate(&GateInput {
            money,
            cost,
            energy,
            energy_cost,
        })
    }

    #[test]
    fn money_is_checked_first() {
        assert_eq!(run(10.0, 20.0, Some(0.0), 10.0), Gate::CannotAfford);
    }

    #[test]
    fn tired_only_when_energy_is_numeric_and_short() {
        assert_eq!(run(100.0, 20.0, Some(5.0), 10.0), Gate::TooTired);
        assert_eq!(run(100.0, 20.0, None, 10.0), Gate::Ok);
        assert_eq!(run(100.0, 20.0, Some(10.0), 10.0), Gate::Ok);
    }
}

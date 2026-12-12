//! One day's price step for a stock (src/js/game/StockMarket.js, Stock.update).
//! JS sums the correlation and world-event effects (they iterate game objects)
//! and draws the two random numbers; this module applies the arithmetic.

#[derive(Debug, Clone, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StepInput {
    pub old_price: f64,
    pub base_trend: f64,
    pub sector_effect: f64,
    pub correlation_effect: f64,
    pub world_event_effect: f64,
    pub volatility: f64,
    /// News volatility multiplier; falsy values (0, NaN) count as 1, as `x || 1` did
    pub volatility_multiplier: f64,
    /// First Math.random() draw, used for the daily noise
    pub noise_roll: f64,
    /// Second Math.random() draw, used for volume
    pub volume_roll: f64,
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StepOutput {
    pub price: f64,
    pub last_change: f64,
    pub last_change_pct: f64,
    pub volume: f64,
}

/// Penny-stock floor, as the JS `if (price < 0.01) price = 0.01`
pub const MIN_PRICE: f64 = 0.01;

pub fn step(input: &StepInput) -> StepOutput {
    let multiplier = if input.volatility_multiplier.is_nan() || input.volatility_multiplier == 0.0 {
        1.0
    } else {
        input.volatility_multiplier
    };
    let noise = (input.noise_roll - 0.5) * 2.0 * input.volatility * multiplier;
    let change_pct =
        input.base_trend + input.sector_effect + input.correlation_effect + input.world_event_effect + noise;

    let mut price = input.old_price * (1.0 + change_pct);
    if price < MIN_PRICE {
        price = MIN_PRICE;
    }
    let last_change = price - input.old_price;
    let volume = change_pct.abs() * 1_000_000.0 + input.volume_roll * 500_000.0;

    StepOutput {
        price,
        last_change,
        last_change_pct: change_pct,
        volume,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn base() -> StepInput {
        StepInput {
            old_price: 100.0,
            base_trend: 0.0,
            sector_effect: 0.0,
            correlation_effect: 0.0,
            world_event_effect: 0.0,
            volatility: 0.0,
            volatility_multiplier: 1.0,
            noise_roll: 0.5,
            volume_roll: 0.0,
        }
    }

    #[test]
    fn flat_day_keeps_price() {
        let out = step(&base());
        assert_eq!(out.price, 100.0);
        assert_eq!(out.last_change, 0.0);
        assert_eq!(out.volume, 0.0);
    }

    #[test]
    fn penny_floor_applies() {
        let mut i = base();
        i.base_trend = -2.0;
        assert_eq!(step(&i).price, MIN_PRICE);
    }
}

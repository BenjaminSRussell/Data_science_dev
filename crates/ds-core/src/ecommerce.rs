//! One week of the e-commerce business (src/js/game/InvestmentEcommerceSystem.js,
//! processWeeklyOperations). JS reads each product's stock and price, then
//! applies the results to the business and the player's money. This module
//! does the arithmetic: marketing and reputation multipliers, the sales cap,
//! the demand split per product, units shipped, revenue, operating costs,
//! marketing decay and the reputation gain.

use crate::js_math;

pub const MARKETING_CAP: f64 = 2.0;
pub const MARKETING_DIVISOR: f64 = 1000.0;
pub const REPUTATION_DIVISOR: f64 = 100.0;
pub const BASE_SALES_PER_PRODUCT: f64 = 10.0;
pub const OPERATING_COST_PER_PRODUCT: f64 = 50.0;
/// Share of the marketing budget that survives a week
pub const MARKETING_KEEP: f64 = 0.75;
pub const REPUTATION_CAP: f64 = 100.0;
pub const UNITS_PER_REPUTATION: f64 = 10.0;

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WeekInput {
    /// Price per product, in store order
    pub prices: Vec<f64>,
    /// Stock on hand per product, aligned with `prices` (JS passes `|| 0`)
    pub inventory: Vec<f64>,
    pub marketing_budget: f64,
    pub reputation: f64,
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WeekOutput {
    pub revenue: f64,
    pub expenses: f64,
    pub profit: f64,
    pub sales: f64,
    pub units_sold: f64,
    /// Units shipped per product, aligned with the input order
    pub sold: Vec<f64>,
    /// Stock left per product after shipping
    pub remaining_inventory: Vec<f64>,
    pub marketing_budget: f64,
    pub reputation: f64,
}

pub fn week(input: &WeekInput) -> WeekOutput {
    let n = input.prices.len();
    let marketing_effect = js_math::min(MARKETING_CAP, 1.0 + input.marketing_budget / MARKETING_DIVISOR);
    let reputation_effect = 1.0 + input.reputation / REPUTATION_DIVISOR;

    let base_sales = n as f64 * BASE_SALES_PER_PRODUCT;
    let sales = (base_sales * marketing_effect * reputation_effect).floor();
    let demand_per_product = if n > 0 { (sales / n as f64).floor() } else { 0.0 };

    let mut revenue = 0.0;
    let mut units_sold = 0.0;
    let mut sold = Vec::with_capacity(n);
    let mut remaining_inventory = Vec::with_capacity(n);
    for (i, price) in input.prices.iter().enumerate() {
        let stock = input.inventory.get(i).copied().unwrap_or(0.0);
        let shipped = js_math::min(demand_per_product, stock);
        revenue += shipped * price;
        units_sold += shipped;
        sold.push(shipped);
        remaining_inventory.push(stock - shipped);
    }

    // Marketing was paid up front; only operating costs recur (#1005)
    let expenses = n as f64 * OPERATING_COST_PER_PRODUCT;
    let marketing_budget = (input.marketing_budget * MARKETING_KEEP).floor();

    // Reputation comes from orders filled, not demand (#1356)
    let reputation = js_math::min(
        REPUTATION_CAP,
        input.reputation + (units_sold / UNITS_PER_REPUTATION).floor(),
    );

    WeekOutput {
        revenue,
        expenses,
        profit: revenue - expenses,
        sales,
        units_sold,
        sold,
        remaining_inventory,
        marketing_budget,
        reputation,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input(prices: Vec<f64>, inventory: Vec<f64>) -> WeekInput {
        WeekInput {
            prices,
            inventory,
            marketing_budget: 0.0,
            reputation: 0.0,
        }
    }

    #[test]
    fn no_products_means_no_sales() {
        let out = week(&WeekInput::default());
        assert_eq!(out.sales, 0.0);
        assert_eq!(out.profit, 0.0);
        assert!(out.sold.is_empty());
    }

    #[test]
    fn sales_are_split_and_capped_by_stock() {
        // 2 products -> base 20 sales, demand 10 each; stock 4 and 50
        let out = week(&input(vec![5.0, 2.0], vec![4.0, 50.0]));
        assert_eq!(out.sales, 20.0);
        assert_eq!(out.sold, vec![4.0, 10.0]);
        assert_eq!(out.units_sold, 14.0);
        assert_eq!(out.revenue, 4.0 * 5.0 + 10.0 * 2.0);
        assert_eq!(out.remaining_inventory, vec![0.0, 40.0]);
        assert_eq!(out.expenses, 2.0 * 50.0);
    }

    #[test]
    fn marketing_multiplier_is_capped_at_two() {
        let mut i = input(vec![1.0], vec![1000.0]);
        i.marketing_budget = 50_000.0;
        let out = week(&i);
        assert_eq!(out.sales, 20.0);
        assert_eq!(out.marketing_budget, 37_500.0);
    }

    #[test]
    fn reputation_grows_with_units_and_caps_at_100() {
        let mut i = input(vec![1.0], vec![500.0]);
        i.reputation = 99.0;
        let out = week(&i);
        assert_eq!(out.units_sold, 19.0);
        assert_eq!(out.reputation, 100.0);
    }
}

//! Map helper numbers (src/js/helpers/MapHelpers.js). A vehicle's resale price is half its
//! price, rounded down. A position becomes a percentage of the grid size, the way the player
//! marker and the route overlay place it. JS keeps the vehicle list, the DOM work and the
//! travel and property flows.

/// Resale price: floor(price * 0.5).
pub fn vehicle_sale_price(price: f64) -> f64 {
    (price * 0.5).floor()
}

/// Grid coordinate as a percentage of the grid size: value / size * 100.
pub fn grid_percent(value: f64, grid_size: f64) -> f64 {
    (value / grid_size) * 100.0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sale_price_is_half_rounded_down() {
        assert_eq!(vehicle_sale_price(1000.0), 500.0);
        assert_eq!(vehicle_sale_price(999.0), 499.0);
        assert_eq!(vehicle_sale_price(0.0), 0.0);
    }

    #[test]
    fn grid_percent_places_a_cell() {
        assert_eq!(grid_percent(15.0, 30.0), 50.0);
        assert_eq!(grid_percent(0.0, 30.0), 0.0);
    }
}

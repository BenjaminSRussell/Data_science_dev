//! Location positioning rules (src/js/utils/PositioningHelper.js and the location half of
//! src/js/utils/PositioningVerifier.js). The DOM style checks (element transform/z-index,
//! image object-fit/object-position) stay JS: they read live element styles. So does
//! isPositioningCorrect, whose short-circuit property reads are the whole rule.
//!
//! The JS wrappers pass a coordinate as NaN when it is not a number, so `Number.isFinite`
//! (which is false for non-numbers) and `f64::is_finite` agree.

/// The verifier's fixed grid size (PositioningVerifier.verifyLocations uses 30, not
/// WORLD_GRID_SIZE).
pub const VERIFIER_GRID: f64 = 30.0;

/// PositioningHelper.detectCoordinateSystem: true for 'grid', false for 'pixel'. Anything
/// finite at or below the grid size is grid (negatives included, as in JS).
pub fn is_grid(x: f64, y: f64, grid_size: f64) -> bool {
    x.is_finite() && y.is_finite() && x <= grid_size && y <= grid_size
}

/// How verifyLocations classifies a position that has both x and y defined.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[repr(u8)]
pub enum LocationClass {
    /// Grid coordinates inside 0..30 on both axes.
    Grid = 0,
    /// Grid coordinates outside 0..30 ("Grid coordinates out of bounds (0-29)").
    OutOfBounds = 1,
    /// Not grid ("Invalid coordinate system - must be grid (0-30)").
    NotGrid = 2,
}

pub fn classify_location(x: f64, y: f64) -> LocationClass {
    if !is_grid(x, y, VERIFIER_GRID) {
        LocationClass::NotGrid
    } else if x < 0.0 || x >= VERIFIER_GRID || y < 0.0 || y >= VERIFIER_GRID {
        LocationClass::OutOfBounds
    } else {
        LocationClass::Grid
    }
}

/// verifyLocations' conflict pass over the in-bounds grid positions, in order. For each
/// position, the index of the earlier position that first took the same cell
/// (`Math.floor(x), Math.floor(y)`), or -1 if it is the first in its cell. JS keys the
/// cell by the string `${floor(x)},${floor(y)}`, so -0 and 0 are the same cell; the
/// integer cell used here agrees.
pub fn first_occupants(xs: &[f64], ys: &[f64]) -> Vec<i32> {
    let mut seen: std::collections::HashMap<(i64, i64), i32> = std::collections::HashMap::new();
    xs.iter()
        .zip(ys)
        .enumerate()
        .map(|(i, (&x, &y))| {
            let cell = (x.floor() as i64, y.floor() as i64);
            match seen.get(&cell) {
                Some(&first) => first,
                None => {
                    seen.insert(cell, i as i32);
                    -1
                }
            }
        })
        .collect()
}

use wasm_bindgen::prelude::*;

#[wasm_bindgen(js_name = positioningIsGrid)]
pub fn positioning_is_grid_wasm(x: f64, y: f64, grid_size: f64) -> bool {
    is_grid(x, y, grid_size)
}

/// 0 in-bounds grid, 1 grid out of bounds, 2 not grid.
#[wasm_bindgen(js_name = positioningClassifyLocation)]
pub fn positioning_classify_location_wasm(x: f64, y: f64) -> u8 {
    classify_location(x, y) as u8
}

#[wasm_bindgen(js_name = positioningFirstOccupants)]
pub fn positioning_first_occupants_wasm(xs: &[f64], ys: &[f64]) -> Vec<i32> {
    first_occupants(xs, ys)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn grid_detection_matches_js_edges() {
        assert!(is_grid(0.0, 0.0, 30.0));
        assert!(is_grid(30.0, 30.0, 30.0));
        assert!(is_grid(-5.0, 2.5, 30.0));
        assert!(!is_grid(30.5, 0.0, 30.0));
        assert!(!is_grid(f64::NAN, 0.0, 30.0));
        assert!(!is_grid(f64::INFINITY, 0.0, 30.0));
        assert!(!is_grid(1.0, 1.0, f64::NAN));
    }

    #[test]
    fn classification() {
        assert_eq!(classify_location(0.0, 29.9), LocationClass::Grid);
        assert_eq!(classify_location(30.0, 0.0), LocationClass::OutOfBounds);
        assert_eq!(classify_location(-0.5, 3.0), LocationClass::OutOfBounds);
        assert_eq!(classify_location(-0.0, 3.0), LocationClass::Grid);
        assert_eq!(classify_location(31.0, 0.0), LocationClass::NotGrid);
        assert_eq!(classify_location(f64::NAN, 0.0), LocationClass::NotGrid);
    }

    #[test]
    fn conflicts_point_at_the_first_occupant() {
        let xs = [1.0, 1.9, 2.0, 1.2, -0.0, 0.5];
        let ys = [1.0, 1.1, 1.0, 1.99, 0.0, 0.0];
        assert_eq!(first_occupants(&xs, &ys), vec![-1, 0, -1, 0, -1, 4]);
    }
}

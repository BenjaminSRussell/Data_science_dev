//! Grid cell rules (src/js/game/MapGridSystem.js). A cell is valid when both coordinates are
//! integers inside 0..=max, the clamp snaps to the containing cell (floor) and then to bounds,
//! and a tile is in a circle when dx*dx + dy*dy <= r*r. JS keeps the pixel and percent
//! conversions, the rectangle and circle iteration, and the config.

/// Integer cell inside [0, max_x] x [0, max_y]. Non-integers (including NaN) are invalid.
pub fn is_valid_grid_coord(x: f64, y: f64, max_x: f64, max_y: f64) -> bool {
    x.fract() == 0.0
        && y.fract() == 0.0
        && x.is_finite()
        && y.is_finite()
        && x >= 0.0
        && x <= max_x
        && y >= 0.0
        && y <= max_y
}

/// max(0, min(max, floor(v))) as in the JS clamp; NaN stays NaN.
pub fn clamp_grid_axis(v: f64, max: f64) -> f64 {
    let f = v.floor();
    if f.is_nan() {
        return f;
    }
    f.min(max).max(0.0)
}

/// Squared-distance test for a tile at offset (dx, dy) from the centre, radius r.
pub fn in_grid_circle(dx: f64, dy: f64, radius: f64) -> bool {
    dx * dx + dy * dy <= radius * radius
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn valid_only_for_integers_in_bounds() {
        assert!(is_valid_grid_coord(0.0, 0.0, 9.0, 9.0));
        assert!(is_valid_grid_coord(9.0, 9.0, 9.0, 9.0));
        assert!(!is_valid_grid_coord(10.0, 0.0, 9.0, 9.0));
        assert!(!is_valid_grid_coord(-1.0, 0.0, 9.0, 9.0));
        assert!(!is_valid_grid_coord(12.5, 3.0, 9.0, 9.0));
        assert!(!is_valid_grid_coord(f64::NAN, 3.0, 9.0, 9.0));
    }

    #[test]
    fn clamp_floors_then_bounds() {
        assert_eq!(clamp_grid_axis(12.7, 9.0), 9.0);
        assert_eq!(clamp_grid_axis(-3.2, 9.0), 0.0);
        assert_eq!(clamp_grid_axis(4.9, 9.0), 4.0);
        assert!(clamp_grid_axis(f64::NAN, 9.0).is_nan());
    }

    #[test]
    fn circle_includes_boundary() {
        assert!(in_grid_circle(3.0, 4.0, 5.0));
        assert!(!in_grid_circle(3.0, 4.1, 5.0));
    }
}

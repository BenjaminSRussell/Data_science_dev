//! Park tree and commercial decoration counts (src/js/game/MapEnvironmentSystem.js
//! addParkElements and addCommercialDecorations). A zone places one feature per
//! `divisor` cells of its area: floor(span_x * span_y / divisor). JS keeps the bounds
//! spans and the placement loops; NaN spans give NaN, as in JS.

/// floor(span_x * span_y / divisor), the multiplication before the division as in JS.
pub fn feature_count(span_x: f64, span_y: f64, divisor: f64) -> f64 {
    ((span_x * span_y) / divisor).floor()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn park_uses_one_in_four_cells() {
        // a 5 x 4 zone has 20 cells, so 5 trees
        assert_eq!(feature_count(5.0, 4.0, 4.0), 5.0);
    }

    #[test]
    fn decorations_use_one_in_eight_cells() {
        assert_eq!(feature_count(5.0, 4.0, 8.0), 2.0);
    }

    #[test]
    fn rounds_down() {
        assert_eq!(feature_count(3.0, 3.0, 4.0), 2.0);
    }

    #[test]
    fn nan_span_stays_nan() {
        assert!(feature_count(f64::NAN, 4.0, 4.0).is_nan());
    }
}

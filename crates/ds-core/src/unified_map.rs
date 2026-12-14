//! Grid-to-screen math for the PixiJS map (src/js/game/UnifiedMapSystem.js): the scale from a
//! grid coordinate to a pixel, a zone's grid bounds to its screen rectangle, the checkered grass
//! cells, and the grid lines the roads are drawn on. The arithmetic follows the JS expressions
//! operation by operation, so NaN and infinities come out the same. JS keeps the Pixi objects,
//! the colour and size tables, the random park trees, the pulse animation, the container
//! size fallback and every argument coercion.

/// `(v / grid_size) * extent`: a grid coordinate scaled to the screen.
pub fn grid_to_screen(v: f64, grid_size: f64, extent: f64) -> f64 {
    (v / grid_size) * extent
}

/// A zone's inclusive grid bounds as a screen rectangle `[x, y, w, h]`.
pub fn zone_screen_rect(
    min_x: f64,
    min_y: f64,
    max_x: f64,
    max_y: f64,
    grid_size: f64,
    width: f64,
    height: f64,
) -> [f64; 4] {
    [
        (min_x / grid_size) * width,
        (min_y / grid_size) * height,
        ((max_x - min_x + 1.0) / grid_size) * width,
        ((max_y - min_y + 1.0) / grid_size) * height,
    ]
}

/// Top-left corners `[x0, y0, x1, y1, ...]` of the darker 15 px grass squares: x and y step by
/// 15 from 0 while below width and height, and a square is drawn where (x + y) % 30 == 0.
/// The order is x-major, as the JS loops run.
pub fn grass_checker_cells(width: f64, height: f64) -> Vec<f64> {
    let mut out = Vec::new();
    let mut x = 0.0;
    while x < width {
        let mut y = 0.0;
        while y < height {
            if (x + y) % 30.0 == 0.0 {
                out.push(x);
                out.push(y);
            }
            y += 15.0;
        }
        x += 15.0;
    }
    out
}

/// Grid offsets `start, start + step, ...` strictly below `limit` (a road every `step` tiles).
pub fn grid_line_offsets(start: f64, step: f64, limit: f64) -> Vec<f64> {
    let mut out = Vec::new();
    let mut v = start;
    while v < limit {
        out.push(v);
        v += step;
    }
    out
}

/// Secondary roads: every 15 tiles from 5, skipping offsets that already hold a main road
/// (multiples of 10).
pub fn secondary_road_offsets(grid_size: f64) -> Vec<f64> {
    grid_line_offsets(5.0, 15.0, grid_size)
        .into_iter()
        .filter(|v| v % 10.0 != 0.0)
        .collect()
}

use wasm_bindgen::prelude::*;

#[wasm_bindgen(js_name = mapGridToScreen)]
pub fn grid_to_screen_wasm(v: f64, grid_size: f64, extent: f64) -> f64 {
    grid_to_screen(v, grid_size, extent)
}

// Flat f64 arguments mirror the JS zone bounds; wasm-bindgen has no cheap struct arg.
#[allow(clippy::too_many_arguments)]
#[wasm_bindgen(js_name = mapZoneScreenRect)]
pub fn zone_screen_rect_wasm(
    min_x: f64,
    min_y: f64,
    max_x: f64,
    max_y: f64,
    grid_size: f64,
    width: f64,
    height: f64,
) -> Vec<f64> {
    zone_screen_rect(min_x, min_y, max_x, max_y, grid_size, width, height).to_vec()
}

#[wasm_bindgen(js_name = mapGrassCheckerCells)]
pub fn grass_checker_cells_wasm(width: f64, height: f64) -> Vec<f64> {
    grass_checker_cells(width, height)
}

#[wasm_bindgen(js_name = mapGridLineOffsets)]
pub fn grid_line_offsets_wasm(start: f64, step: f64, limit: f64) -> Vec<f64> {
    grid_line_offsets(start, step, limit)
}

#[wasm_bindgen(js_name = mapSecondaryRoadOffsets)]
pub fn secondary_road_offsets_wasm(grid_size: f64) -> Vec<f64> {
    secondary_road_offsets(grid_size)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn grid_to_screen_scales() {
        assert_eq!(grid_to_screen(15.0, 30.0, 900.0), 450.0);
        assert_eq!(grid_to_screen(0.0, 30.0, 900.0), 0.0);
        assert!(grid_to_screen(f64::NAN, 30.0, 900.0).is_nan());
        assert!(grid_to_screen(1.0, 0.0, 900.0).is_infinite());
    }

    #[test]
    fn zone_rect_is_inclusive() {
        assert_eq!(
            zone_screen_rect(0.0, 0.0, 9.0, 4.0, 10.0, 300.0, 600.0),
            [0.0, 0.0, 300.0, 300.0]
        );
        let r = zone_screen_rect(f64::NAN, 1.0, 2.0, 3.0, 2.0, 300.0, 300.0);
        assert!(r[0].is_nan() && r[2].is_nan());
        assert_eq!(r[1], 150.0);
    }

    #[test]
    fn grass_cells_checker() {
        assert_eq!(grass_checker_cells(31.0, 16.0), vec![0.0, 0.0, 15.0, 15.0, 30.0, 0.0]);
        assert!(grass_checker_cells(f64::NAN, 100.0).is_empty());
        assert!(grass_checker_cells(0.0, 100.0).is_empty());
    }

    #[test]
    fn road_offsets() {
        assert_eq!(grid_line_offsets(10.0, 10.0, 30.0), vec![10.0, 20.0]);
        assert_eq!(grid_line_offsets(6.0, 6.0, 30.0), vec![6.0, 12.0, 18.0, 24.0]);
        assert!(grid_line_offsets(5.0, 15.0, f64::NAN).is_empty());
        assert_eq!(secondary_road_offsets(30.0), vec![5.0]);
        assert_eq!(secondary_road_offsets(60.0), vec![5.0, 35.0]);
    }
}

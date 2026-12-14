//! Road pathfinding rules from `src/js/game/MapNavigationSystem.js`.
//!
//! The A* search, the Manhattan heuristic, the road/off-road step cost and the
//! travel-time rule. The grid and road lookups stay in JS: the search asks for
//! a tile's neighbours and step cost through callbacks, in the same order the
//! JS made those calls.

use std::collections::{HashMap, HashSet};

/// Cost of stepping onto a road-side (non-road) tile. A road tile costs 1.
pub const OFF_ROAD_COST: f64 = 2.0;

/// `Math.abs(x1 - x2) + Math.abs(y1 - y2)`.
pub fn heuristic(x1: f64, y1: f64, x2: f64, y2: f64) -> f64 {
    (x1 - x2).abs() + (y1 - y2).abs()
}

/// 1 on a road, [`OFF_ROAD_COST`] beside it.
pub fn step_cost(is_road: bool) -> f64 {
    if is_road { 1.0 } else { OFF_ROAD_COST }
}

/// `Math.max(1, Math.ceil(pathLength / speed))`; the caller has already
/// replaced a non-positive or invalid speed with 1 and handled an empty path.
pub fn travel_time(path_length: f64, speed: f64) -> f64 {
    crate::js_math::max(1.0, (path_length / speed).ceil())
}

/// A JS template-literal key (`${x},${y}`) is the same for two numbers
/// exactly when they are equal, except that `0` and `-0` share "0" and every
/// NaN prints as "NaN". This canonical bit pattern keeps those rules.
fn key_part(v: f64) -> u64 {
    if v.is_nan() {
        f64::NAN.to_bits()
    } else if v == 0.0 {
        0
    } else {
        v.to_bits()
    }
}

fn key(x: f64, y: f64) -> (u64, u64) {
    (key_part(x), key_part(y))
}

struct Node {
    x: f64,
    y: f64,
    g: f64,
    h: f64,
    f: f64,
    parent: Option<usize>,
}

/// Comparator result `a.f - b.f` as `Array.prototype.sort` reads it: a NaN
/// difference counts as equal.
fn js_order(diff: f64) -> std::cmp::Ordering {
    if diff < 0.0 {
        std::cmp::Ordering::Less
    } else if diff > 0.0 {
        std::cmp::Ordering::Greater
    } else {
        std::cmp::Ordering::Equal
    }
}

/// A* from (start) to (end), the same search as `aStarPathfinding` in JS:
/// the open list is stably re-sorted by `f` each step and the first node is
/// taken; a neighbour already open is updated only on a strictly lower `g`.
/// Returns the path as (x, y) pairs from start to end, or empty if none.
///
/// `neighbors(x, y)` and `step_cost(x, y)` are called in the JS order, and an
/// error from either stops the search and is returned.
pub fn a_star<E>(
    start_x: f64,
    start_y: f64,
    end_x: f64,
    end_y: f64,
    mut neighbors: impl FnMut(f64, f64) -> Result<Vec<(f64, f64)>, E>,
    mut step_cost: impl FnMut(f64, f64) -> Result<f64, E>,
) -> Result<Vec<(f64, f64)>, E> {
    let start_h = heuristic(start_x, start_y, end_x, end_y);
    let mut nodes = vec![Node {
        x: start_x,
        y: start_y,
        g: 0.0,
        h: start_h,
        f: start_h,
        parent: None,
    }];
    let mut open: Vec<usize> = vec![0];
    let mut open_map: HashMap<(u64, u64), usize> = HashMap::new();
    let mut closed: HashSet<(u64, u64)> = HashSet::new();
    open_map.insert(key(start_x, start_y), 0);

    while !open.is_empty() {
        open.sort_by(|&a, &b| js_order(nodes[a].f - nodes[b].f));
        let current = open.remove(0);
        let (cx, cy, cg) = (nodes[current].x, nodes[current].y, nodes[current].g);
        open_map.remove(&key(cx, cy));

        if cx == end_x && cy == end_y {
            let mut path = Vec::new();
            let mut node = Some(current);
            while let Some(i) = node {
                path.push((nodes[i].x, nodes[i].y));
                node = nodes[i].parent;
            }
            path.reverse();
            return Ok(path);
        }

        closed.insert(key(cx, cy));

        for (nx, ny) in neighbors(cx, cy)? {
            let k = key(nx, ny);
            if closed.contains(&k) {
                continue;
            }
            let g = cg + step_cost(nx, ny)?;
            let h = heuristic(nx, ny, end_x, end_y);
            let f = g + h;
            if let Some(&i) = open_map.get(&k) {
                let existing = &mut nodes[i];
                if g < existing.g {
                    existing.g = g;
                    existing.h = h;
                    existing.f = f;
                    existing.parent = Some(current);
                }
            } else {
                nodes.push(Node {
                    x: nx,
                    y: ny,
                    g,
                    h,
                    f,
                    parent: Some(current),
                });
                let i = nodes.len() - 1;
                open.push(i);
                open_map.insert(k, i);
            }
        }
    }
    Ok(Vec::new())
}

use wasm_bindgen::prelude::*;

/// Flat `[x0, y0, x1, y1, ...]` from a JS `Float64Array`-like value.
fn pairs(v: &JsValue) -> Vec<(f64, f64)> {
    let flat = js_sys::Float64Array::new(v).to_vec();
    flat.chunks_exact(2).map(|c| (c[0], c[1])).collect()
}

/// A* search. `neighbors(x, y)` returns a flat `Float64Array` of neighbour
/// coordinates and `stepCost(x, y)` a number; a throw from either is rethrown.
/// Returns the path as a flat `Float64Array`.
#[wasm_bindgen(js_name = mapNavAStar)]
pub fn map_nav_a_star_js(
    start_x: f64,
    start_y: f64,
    end_x: f64,
    end_y: f64,
    neighbors: &js_sys::Function,
    step_cost: &js_sys::Function,
) -> Result<Vec<f64>, JsValue> {
    let path = a_star(
        start_x,
        start_y,
        end_x,
        end_y,
        |x, y| {
            neighbors
                .call2(&JsValue::NULL, &x.into(), &y.into())
                .map(|v| pairs(&v))
        },
        |x, y| {
            step_cost
                .call2(&JsValue::NULL, &x.into(), &y.into())
                .map(|v| v.as_f64().unwrap_or(f64::NAN))
        },
    )?;
    Ok(path.into_iter().flat_map(|(x, y)| [x, y]).collect())
}

#[wasm_bindgen(js_name = mapNavHeuristic)]
pub fn map_nav_heuristic_js(x1: f64, y1: f64, x2: f64, y2: f64) -> f64 {
    heuristic(x1, y1, x2, y2)
}

#[wasm_bindgen(js_name = mapNavStepCost)]
pub fn map_nav_step_cost_js(is_road: bool) -> f64 {
    step_cost(is_road)
}

#[wasm_bindgen(js_name = mapNavTravelTime)]
pub fn map_nav_travel_time_js(path_length: f64, speed: f64) -> f64 {
    travel_time(path_length, speed)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::convert::Infallible;

    /// A grid `w` x `h` with roads given as a set; walkable = road or beside one.
    fn search(
        roads: &[(i32, i32)],
        w: i32,
        h: i32,
        start: (f64, f64),
        end: (f64, f64),
    ) -> Vec<(f64, f64)> {
        let road: HashSet<(i32, i32)> = roads.iter().copied().collect();
        let is_road = |x: f64, y: f64| road.contains(&(x as i32, y as i32));
        let neighbors = |x: f64, y: f64| -> Result<Vec<(f64, f64)>, Infallible> {
            let mut out = Vec::new();
            for (dx, dy) in [(0.0, -1.0), (1.0, 0.0), (0.0, 1.0), (-1.0, 0.0)] {
                let (nx, ny) = (x + dx, y + dy);
                if nx < 0.0 || ny < 0.0 || nx >= w as f64 || ny >= h as f64 {
                    continue;
                }
                let adj = is_road(nx - 1.0, ny)
                    || is_road(nx + 1.0, ny)
                    || is_road(nx, ny - 1.0)
                    || is_road(nx, ny + 1.0);
                if is_road(nx, ny) || adj {
                    out.push((nx, ny));
                }
            }
            Ok(out)
        };
        let cost = |x: f64, y: f64| -> Result<f64, Infallible> { Ok(step_cost(is_road(x, y))) };
        a_star(start.0, start.1, end.0, end.1, neighbors, cost).unwrap()
    }

    #[test]
    fn heuristic_is_manhattan() {
        assert_eq!(heuristic(0.0, 0.0, 3.0, 4.0), 7.0);
        assert_eq!(heuristic(-2.0, 5.0, 1.0, 1.0), 7.0);
        assert!(heuristic(f64::NAN, 0.0, 1.0, 1.0).is_nan());
    }

    #[test]
    fn step_cost_and_travel_time() {
        assert_eq!(step_cost(true), 1.0);
        assert_eq!(step_cost(false), OFF_ROAD_COST);
        assert_eq!(travel_time(10.0, 1.0), 10.0);
        assert_eq!(travel_time(10.0, 3.0), 4.0);
        assert_eq!(travel_time(1.0, 50.0), 1.0);
        assert_eq!(travel_time(10.0, f64::INFINITY), 1.0);
    }

    #[test]
    fn follows_a_straight_road() {
        let roads: Vec<_> = (0..6).map(|x| (x, 0)).collect();
        let path = search(&roads, 10, 10, (0.0, 0.0), (5.0, 0.0));
        let want: Vec<_> = (0..6).map(|x| (x as f64, 0.0)).collect();
        assert_eq!(path, want);
    }

    #[test]
    fn start_equals_end_is_one_node() {
        assert_eq!(search(&[], 3, 3, (1.0, 1.0), (1.0, 1.0)), vec![(1.0, 1.0)]);
    }

    #[test]
    fn unreachable_is_empty() {
        let path = search(&[(0, 0)], 10, 10, (0.0, 0.0), (8.0, 8.0));
        assert!(path.is_empty());
    }

    #[test]
    fn prefers_road_over_equal_length_side_tiles() {
        // Road along y=1; walking y=0 is the same length but costs more.
        let roads: Vec<_> = (0..5).map(|x| (x, 1)).collect();
        let path = search(&roads, 6, 3, (0.0, 1.0), (4.0, 1.0));
        assert!(path.iter().all(|&(_, y)| y == 1.0));
    }

    #[test]
    fn negative_zero_matches_zero_key() {
        let roads: Vec<_> = (0..3).map(|x| (x, 0)).collect();
        let path = search(&roads, 5, 5, (-0.0, 0.0), (2.0, 0.0));
        assert_eq!(path.len(), 3);
        assert!(path[0].0.is_sign_negative());
    }

    #[test]
    fn nan_end_is_never_reached() {
        let roads: Vec<_> = (0..3).map(|x| (x, 0)).collect();
        assert!(search(&roads, 5, 5, (0.0, 0.0), (f64::NAN, 0.0)).is_empty());
    }

    #[test]
    fn callback_error_stops_the_search() {
        let r: Result<Vec<(f64, f64)>, &str> =
            a_star(0.0, 0.0, 1.0, 0.0, |_, _| Err("boom"), |_, _| Ok(1.0));
        assert_eq!(r, Err("boom"));
    }
}

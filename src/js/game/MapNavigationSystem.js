/**
 * MapNavigationSystem.js
 * Map navigation system with pathfinding using roads
 * Calculates travel time and shows visual path indicators
 *
 * The A* search, heuristic, step cost and travel-time rule run in Rust/WASM
 * (crates/ds-core/src/map_navigation.rs). This class keeps the grid and road
 * lookups (passed to the search as callbacks), the path cache and the pixel
 * segments.
 */

import { mapNavAStar, mapNavHeuristic, mapNavStepCost, mapNavTravelTime } from '../wasm/core.js';

export class MapNavigationSystem {
    static OFF_ROAD_COST = 2;

    constructor(gridSystem, roadSystem) {
        this.gridSystem = gridSystem;
        this.roadSystem = roadSystem;
        this.pathCache = new Map();
    }

    /**
     * Find path between two grid coordinates using roads
     * Uses A* pathfinding algorithm
     */
    findPath(startX, startY, endX, endY) {
        const cacheKey = `${startX},${startY}-${endX},${endY}`;
        if (this.pathCache.has(cacheKey)) {
            // Hand out a copy so a caller can't corrupt the cached path
            return this.pathCache.get(cacheKey).slice();
        }
        
        const path = this.aStarPathfinding(startX, startY, endX, endY);
        this.pathCache.set(cacheKey, path);
        return path.slice();
    }

    /**
     * A* pathfinding algorithm
     */
    aStarPathfinding(startX, startY, endX, endY) {
        // Non-number coordinates make the JS keys and `x + dx` coerce
        // (string concatenation); only plain numbers go to Rust.
        if (typeof startX !== 'number' || typeof startY !== 'number' ||
            typeof endX !== 'number' || typeof endY !== 'number') {
            return legacyAStar(this, startX, startY, endX, endY);
        }
        const flat = mapNavAStar(
            startX, startY, endX, endY,
            (x, y) => {
                const neighbors = this.getNeighbors(x, y);
                const out = new Float64Array(neighbors.length * 2);
                neighbors.forEach((n, i) => { out[2 * i] = n.x; out[2 * i + 1] = n.y; });
                return out;
            },
            (x, y) => this.stepCost(x, y)
        );
        const path = [];
        for (let i = 0; i < flat.length; i += 2) path.push({ x: flat[i], y: flat[i + 1] });
        return path;
    }

    /**
     * Get valid neighbors (must be on roads or adjacent to roads)
     */
    getNeighbors(x, y) {
        const neighbors = [];
        const directions = [
            { dx: 0, dy: -1 }, // up
            { dx: 1, dy: 0 },  // right
            { dx: 0, dy: 1 },  // down
            { dx: -1, dy: 0 }  // left
        ];
        
        for (const dir of directions) {
            const nx = x + dir.dx;
            const ny = y + dir.dy;
            
            if (this.gridSystem.isValidGridCoord(nx, ny)) {
                // Allow movement onto roads or road-side tiles. (A separate
                // isRoad(x, y) check was redundant: if the current tile is a
                // road, every neighbour is already adjacent to it, #1942.)
                if (this.roadSystem.isRoad(nx, ny) || this.isAdjacentToRoad(nx, ny)) {
                    neighbors.push({ x: nx, y: ny });
                }
            }
        }
        
        return neighbors;
    }

    /**
     * Cost of stepping onto a tile: 1 on road, OFF_ROAD_COST beside it.
     * The Manhattan heuristic stays admissible because every step costs >= 1.
     */
    stepCost(x, y) {
        return mapNavStepCost(!!this.roadSystem.isRoad(x, y));
    }

    /**
     * Check if coordinate is adjacent to a road
     */
    isAdjacentToRoad(x, y) {
        return this.roadSystem.isRoad(x - 1, y) ||
               this.roadSystem.isRoad(x + 1, y) ||
               this.roadSystem.isRoad(x, y - 1) ||
               this.roadSystem.isRoad(x, y + 1);
    }

    /**
     * Heuristic function (Manhattan distance)
     */
    heuristic(x1, y1, x2, y2) {
        return mapNavHeuristic(+x1, +y1, +x2, +y2);
    }

    /**
     * Calculate travel time based on path and vehicle speed
     */
    calculateTravelTime(path, vehicleSpeed = 1) {
        if (!Array.isArray(path) || path.length === 0) return 0;
        // A zero/negative/invalid speed would give Infinity or a negative time
        if (!(Number(vehicleSpeed) > 0)) vehicleSpeed = 1;
        
        // Path length over speed, rounded up, at least 1
        return mapNavTravelTime(path.length, +vehicleSpeed);
    }

    /**
     * Get visual path data for rendering
     */
    getPathVisualData(path) {
        if (!Array.isArray(path) || path.length < 2) return [];
        
        const segments = [];
        for (let i = 0; i < path.length - 1; i++) {
            const start = path[i];
            const end = path[i + 1];
            
            segments.push({
                start: this.gridSystem.gridToPixel(start.x, start.y),
                end: this.gridSystem.gridToPixel(end.x, end.y)
            });
        }
        
        return segments;
    }

    /**
     * Clear path cache
     */
    clearCache() {
        this.pathCache.clear();
    }
}

/**
 * The original JS A* for non-number coordinates, whose keys and neighbour
 * sums follow JS coercion that the Rust search does not model.
 */
function legacyAStar(nav, startX, startY, endX, endY) {
    const startH = nav.heuristic(startX, startY, endX, endY);
    const openSet = [{ x: startX, y: startY, g: 0, h: startH, f: startH, parent: null }];
    const closedSet = new Set();
    const openMap = new Map();
    openMap.set(`${startX},${startY}`, openSet[0]);
    while (openSet.length > 0) {
        openSet.sort((a, b) => (a.f ?? (a.g + a.h)) - (b.f ?? (b.g + b.h)));
        const current = openSet.shift();
        openMap.delete(`${current.x},${current.y}`);
        if (current.x === endX && current.y === endY) {
            const path = [];
            let node = current;
            while (node) {
                path.unshift({ x: node.x, y: node.y });
                node = node.parent;
            }
            return path;
        }
        closedSet.add(`${current.x},${current.y}`);
        for (const neighbor of nav.getNeighbors(current.x, current.y)) {
            const key = `${neighbor.x},${neighbor.y}`;
            if (closedSet.has(key)) continue;
            const g = current.g + nav.stepCost(neighbor.x, neighbor.y);
            const h = nav.heuristic(neighbor.x, neighbor.y, endX, endY);
            const f = g + h;
            const existing = openMap.get(key);
            if (existing) {
                if (g < existing.g) {
                    existing.g = g;
                    existing.h = h;
                    existing.f = f;
                    existing.parent = current;
                }
            } else {
                const newNode = { x: neighbor.x, y: neighbor.y, g, h, f, parent: current };
                openSet.push(newNode);
                openMap.set(key, newNode);
            }
        }
    }
    return [];
}

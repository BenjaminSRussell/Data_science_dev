/**
 * Unit tests for MapRoadRenderer
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { MapRoadRenderer } from '../../src/js/game/MapRoadRenderer.js';

const TILE = 32;
const GRID_PX = 1000; // totalWidth/totalHeight used when the container has no layout size

describe('MapRoadRenderer', () => {
    let renderer;
    let gridSystem;
    let roadSystem;
    let container;

    beforeEach(() => {
        container = document.createElement('div');
        document.body.appendChild(container);

        gridSystem = {
            tileSize: TILE,
            totalWidth: GRID_PX,
            totalHeight: GRID_PX,
            // Tile centre in pixels
            gridToPixel: (x, y) => ({ x: x * TILE + TILE / 2, y: y * TILE + TILE / 2 })
        };

        roadSystem = {
            getRoads: () => [],
            getIntersections: () => []
        };

        renderer = new MapRoadRenderer(gridSystem, roadSystem, container);
    });

    afterEach(() => {
        document.body.removeChild(container);
    });

    describe('render', () => {
        it('should replace previously rendered road elements instead of duplicating them', () => {
            roadSystem.getRoads = () => [{ id: 'road-1', type: 'local', direction: 'horizontal', position: 0, start: 0, end: 2, width: 1, color: '#888' }];
            renderer.render();
            renderer.render();
            expect(container.children.length).toBe(1);
        });

        it('should render roads', () => {
            roadSystem.getRoads = () => [{ id: 'road-1', type: 'local', direction: 'horizontal', position: 0, start: 0, end: 2, width: 1, color: '#888' }];
            renderer.render();
            expect(container.children.length).toBe(1);
            expect(container.children[0].dataset.roadId).toBe('road-1');
        });

        it('should render intersections', () => {
            roadSystem.getIntersections = () => [{ id: 'intersection-1', x: 0, y: 0, horizontalRoad: { width: 2 }, verticalRoad: { width: 1 } }];
            renderer.render();
            expect(container.children.length).toBe(1);
            expect(container.children[0].dataset.intersectionId).toBe('intersection-1');
        });
    });

    describe('renderRoad', () => {
        it('should render a horizontal road spanning its length in tiles', () => {
            const road = { id: 'road-1', type: 'local', direction: 'horizontal', position: 0, start: 0, end: 2, width: 1, color: '#888' };
            renderer.renderRoad(road);
            expect(container.children.length).toBe(1);
            const el = container.children[0];
            expect(el.dataset.roadId).toBe('road-1');
            // 3 tiles long, 1 tile wide
            expect(el.style.width).toBe(`${(3 * TILE / GRID_PX) * 100}%`);
            expect(el.style.height).toBe(`${(TILE / GRID_PX) * 100}%`);
        });

        it('should render a vertical road spanning its length in tiles', () => {
            const road = { id: 'road-2', type: 'local', direction: 'vertical', position: 0, start: 0, end: 2, width: 1, color: '#888' };
            renderer.renderRoad(road);
            const el = container.children[0];
            expect(el.dataset.roadId).toBe('road-2');
            expect(el.style.width).toBe(`${(TILE / GRID_PX) * 100}%`);
            expect(el.style.height).toBe(`${(3 * TILE / GRID_PX) * 100}%`);
        });
    });

    describe('renderIntersection', () => {
        it('should size the intersection from the wider of its two roads', () => {
            const intersection = { id: 'intersection-1', x: 0, y: 0, horizontalRoad: { width: 2 }, verticalRoad: { width: 1 } };
            renderer.renderIntersection(intersection);
            const el = container.children[0];
            expect(el.dataset.intersectionId).toBe('intersection-1');
            // max(2, 1) tiles square
            expect(el.style.width).toBe(`${(2 * TILE / GRID_PX) * 100}%`);
            expect(el.style.height).toBe(`${(2 * TILE / GRID_PX) * 100}%`);
        });
    });

    describe('clear', () => {
        it('should remove the road elements it rendered', () => {
            renderer.renderRoad({ id: 'road-1', type: 'local', direction: 'horizontal', position: 0, start: 0, end: 2, width: 1, color: '#888' });
            renderer.clear();
            expect(container.children.length).toBe(0);
            expect(renderer.roadElements.size).toBe(0);
        });

        it('should leave unrelated nodes in the shared container alone', () => {
            const foreign = document.createElement('div');
            container.appendChild(foreign);
            renderer.clear();
            expect(container.children.length).toBe(1);
            expect(container.children[0]).toBe(foreign);
        });
    });
});

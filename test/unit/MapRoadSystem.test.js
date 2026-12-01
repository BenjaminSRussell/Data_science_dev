import { describe, it, expect, beforeEach } from 'vitest';
import { MapRoadSystem } from '../../src/js/game/MapRoadSystem.js';

// Mock gridSystem
const gridSystem = {
  gridWidth: 20,
  gridHeight: 20,
  getGridKey: (x, y) => `${x}-${y}`
};

describe('MapRoadSystem', () => {
  let mapRoadSystem;

  // Drop the default network the constructor lays down so a test can build its own roads
  const clearNetwork = () => {
    mapRoadSystem.roads = [];
    mapRoadSystem.intersections = [];
    mapRoadSystem.roadGrid = new Map();
  };

  beforeEach(() => {
    mapRoadSystem = new MapRoadSystem(gridSystem);
  });

  describe('initializeRoadNetwork', () => {
    it('should create MAIN arteries every 10 tiles and SECONDARY streets halfway between', () => {
      const roads = mapRoadSystem.getRoads();
      const positions = (direction, type) => roads
        .filter(r => r.direction === direction && r.type === type)
        .map(r => r.position)
        .sort((a, b) => a - b);

      expect(positions('horizontal', 'MAIN')).toEqual([10]);
      expect(positions('vertical', 'MAIN')).toEqual([10]);
      expect(positions('horizontal', 'SECONDARY')).toEqual([5, 15]);
      expect(positions('vertical', 'SECONDARY')).toEqual([5, 15]);
    });

    it('should use the configured road widths', () => {
      const roads = mapRoadSystem.getRoads();
      expect(roads.filter(r => r.type === 'MAIN').every(r => r.width === 3)).toBe(true);
      expect(roads.filter(r => r.type === 'SECONDARY').every(r => r.width === 2)).toBe(true);
    });

    it('should mark the road band cells and leave block interiors empty', () => {
      // MAIN vertical at x=10 is 3 wide: columns 9..11
      expect(mapRoadSystem.isRoad(9, 3)).toBe(true);
      expect(mapRoadSystem.isRoad(10, 3)).toBe(true);
      expect(mapRoadSystem.isRoad(11, 3)).toBe(true);
      expect(mapRoadSystem.isRoad(12, 3)).toBe(false);
      // Block interior away from every band
      expect(mapRoadSystem.isRoad(2, 2)).toBe(false);
    });
  });

  describe('addRoad', () => {
    it('should add a secondary road with width 2', () => {
      clearNetwork();
      mapRoadSystem.addRoad('horizontal', 5, 'SECONDARY', 3, 15);
      const road = mapRoadSystem.getRoads()[0];
      expect(road).toMatchObject({ direction: 'horizontal', position: 5, type: 'SECONDARY', width: 2, start: 3, end: 15 });
      for (let j = 3; j <= 15; j++) {
        expect(mapRoadSystem.isRoad(j, 5)).toBe(true);
        expect(mapRoadSystem.isRoad(j, 6)).toBe(true);
        expect(mapRoadSystem.isRoad(j, 7)).toBe(false);
      }
    });

    it('should add a main road with width 3', () => {
      clearNetwork();
      mapRoadSystem.addRoad('vertical', 10, 'MAIN', 3, 15);
      const road = mapRoadSystem.getRoads()[0];
      expect(road).toMatchObject({ direction: 'vertical', position: 10, type: 'MAIN', width: 3, start: 3, end: 15 });
      for (let i = 3; i <= 15; i++) {
        expect(mapRoadSystem.isRoad(9, i)).toBe(true);
        expect(mapRoadSystem.isRoad(10, i)).toBe(true);
        expect(mapRoadSystem.isRoad(11, i)).toBe(true);
      }
    });
  });

  describe('findIntersections', () => {
    it('should find intersections correctly', () => {
      clearNetwork();
      mapRoadSystem.addRoad('horizontal', 5, 'MAIN', 3, 15);
      mapRoadSystem.addRoad('vertical', 10, 'MAIN', 3, 15);
      mapRoadSystem.findIntersections();

      const intersection = mapRoadSystem.getIntersectionAt(10, 5);
      expect(intersection).toBeDefined();
      expect(intersection.type).toBe('4-way');
      expect(mapRoadSystem.getIntersections().length).toBe(1);
    });

    it('should not duplicate intersections when called again', () => {
      clearNetwork();
      mapRoadSystem.addRoad('horizontal', 5, 'MAIN', 3, 15);
      mapRoadSystem.addRoad('vertical', 10, 'MAIN', 3, 15);
      mapRoadSystem.findIntersections();
      mapRoadSystem.findIntersections();
      expect(mapRoadSystem.getIntersections().length).toBe(1);
    });
  });

  describe('getRoadsAt', () => {
    it('should return roads at specific x,y', () => {
      clearNetwork();
      mapRoadSystem.addRoad('horizontal', 5, 'MAIN', 3, 15);
      mapRoadSystem.addRoad('vertical', 10, 'MAIN', 3, 15);

      const roadsAt10_5 = mapRoadSystem.getRoadsAt(10, 5);
      expect(roadsAt10_5.length).toBe(2);
      expect(roadsAt10_5.some(road => road.type === 'MAIN' && road.direction === 'horizontal')).toBe(true);
      expect(roadsAt10_5.some(road => road.type === 'MAIN' && road.direction === 'vertical')).toBe(true);
    });
  });

  describe('isRoad', () => {
    it('should return true for cells on a road', () => {
      clearNetwork();
      mapRoadSystem.addRoad('horizontal', 5, 'MAIN', 3, 15);
      expect(mapRoadSystem.isRoad(10, 5)).toBe(true);
    });

    it('should return false for cells not on a road', () => {
      clearNetwork();
      expect(mapRoadSystem.isRoad(10, 5)).toBe(false);
    });
  });

  describe('isOnRoad', () => {
    it('should return true for cells within a road\'s range', () => {
      clearNetwork();
      mapRoadSystem.addRoad('horizontal', 5, 'MAIN', 3, 15);
      expect(mapRoadSystem.isOnRoad(3, 5)).toBe(true);
      expect(mapRoadSystem.isOnRoad(10, 5)).toBe(true);
      expect(mapRoadSystem.isOnRoad(15, 5)).toBe(true);
    });

    it('should return false for cells outside a road\'s range', () => {
      clearNetwork();
      mapRoadSystem.addRoad('horizontal', 5, 'MAIN', 3, 15);
      expect(mapRoadSystem.isOnRoad(2, 5)).toBe(false);
      expect(mapRoadSystem.isOnRoad(16, 5)).toBe(false);
    });
  });
});

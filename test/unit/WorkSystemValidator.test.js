import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { WorkSystemValidator } from '../../src/js/dev/WorkSystemValidator.js';

const TABLE_HTML = `
  <input id="table-filter" />
  <table>
    <thead>
      <tr>
        <th>Column 1</th>
        <th>Column 2</th>
      </tr>
    </thead>
    <tbody>
      <tr><td>Row 1, Col 1</td><td>Row 1, Col 2</td></tr>
      <tr><td>Row 2, Col 1</td><td>Row 2, Col 2</td></tr>
    </tbody>
  </table>
`;

describe('WorkSystemValidator', () => {
  let validator;

  beforeEach(() => {
    document.body.innerHTML = '';
    validator = new WorkSystemValidator({});
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  describe('validateDataIntegrity', () => {
    const withState = (gameState) => new WorkSystemValidator({ gameState }).validateDataIntegrity();

    it('should flag money NaN', async () => {
      const results = await withState({ money: NaN, reputation: 0, rankIndex: 0 });
      expect(results.failed).toBe(1);
      expect(results.errors).toContain('Money is not a valid number');
    });

    it('should flag money non-number', async () => {
      const results = await withState({ money: 'not a number', reputation: 0, rankIndex: 0 });
      expect(results.failed).toBe(1);
      expect(results.errors).toContain('Money is not a valid number');
    });

    it('should flag reputation non-number', async () => {
      const results = await withState({ money: 0, reputation: 'not a number', rankIndex: 0 });
      expect(results.failed).toBe(1);
      expect(results.errors).toContain('Reputation is not a valid number');
    });

    it('should flag rankIndex negative', async () => {
      const results = await withState({ money: 0, reputation: 0, rankIndex: -1 });
      expect(results.failed).toBe(1);
      expect(results.errors).toContain('Rank index is invalid');
    });

    it('should increment passed/failed independently', async () => {
      const results = await withState({ money: NaN, reputation: 500, rankIndex: 3 });
      expect(results.passed).toBe(2);
      expect(results.failed).toBe(1);
      expect(results.errors).toContain('Money is not a valid number');
    });

    it('should report a missing game state', async () => {
      const results = await new WorkSystemValidator({}).validateDataIntegrity();
      expect(results.errors).toContain('Game state not found');
    });
  });

  describe('validateTaskSystem', () => {
    it('should return error for missing task system', async () => {
      const results = await new WorkSystemValidator({}).validateTaskSystem();
      expect(results.error).toBe('Task system not found');
    });

    it('should flag missing task field', async () => {
      const game = {
        taskSystem: { getCurrentTask: () => ({ id: 1, data: {} }) },
        submitChart: () => {}
      };
      const results = await new WorkSystemValidator(game).validateTaskSystem();
      expect(results.errors).toContain('Task missing required field: requirements');
    });
  });

  describe('validateWorkFlow', () => {
    it('should return error for missing task requirements', async () => {
      const game = { taskSystem: { getCurrentTask: () => ({ requirements: 'not an array' }) } };
      const results = await new WorkSystemValidator(game).validateWorkFlow();
      expect(results.errors).toContain('Task requirements missing or invalid');
    });

    it('should fail early if no taskSystem', async () => {
      const results = await new WorkSystemValidator({}).validateWorkFlow();
      expect(results.errors).toContain('Task system not found');
    });
  });

  describe('validateSorting', () => {
    it('should preserve row count after sorting', async () => {
      document.body.innerHTML = TABLE_HTML;
      const table = document.querySelector('table');

      const results = await validator.validateSorting(table);

      expect(results.failed).toBe(0);
      expect(results.passed).toBe(2);
      expect(document.querySelectorAll('tbody tr').length).toBe(2);
    });

    it('should handle repeated sorting without losing rows', async () => {
      document.body.innerHTML = TABLE_HTML;
      const table = document.querySelector('table');

      await validator.validateSorting(table);
      const results = await validator.validateSorting(table);

      expect(results.failed).toBe(0);
      expect(document.querySelectorAll('tbody tr').length).toBe(2);
    });
  });

  describe('validateFiltering', () => {
    it('should return failure when filter input is absent', async () => {
      document.body.innerHTML = TABLE_HTML.replace('<input id="table-filter" />', '');
      const table = document.querySelector('table');

      const results = await validator.validateFiltering(table);

      expect(results.failed).toBe(1);
      expect(results.errors).toContain('Filter input not found');
    });
  });
});

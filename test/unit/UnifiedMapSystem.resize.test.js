/**
 * Regression (playtest round 8): the window resize listener called handleResize before the PIXI
 * app had its renderer, throwing "Cannot read properties of undefined (reading 'resize')" during
 * the new-game playthrough. handleResize must do nothing until the renderer exists.
 */
import { describe, it, expect } from 'vitest';
import { UnifiedMapSystem } from '../../src/js/game/UnifiedMapSystem.js';

describe('UnifiedMapSystem.handleResize', () => {
    it('does nothing while the PIXI app has no renderer yet', () => {
        const fake = { app: {}, container: {}, getDimensions: () => ({ width: 800, height: 600 }) };
        expect(() => UnifiedMapSystem.prototype.handleResize.call(fake)).not.toThrow();
    });

    it('resizes the renderer once it exists', () => {
        const calls = [];
        const fake = {
            app: { renderer: { resize: (w, h) => calls.push([w, h]) } },
            container: {},
            getDimensions: () => ({ width: 800, height: 600 }),
        };
        UnifiedMapSystem.prototype.handleResize.call(fake);
        expect(calls).toEqual([[800, 600]]);
    });
});

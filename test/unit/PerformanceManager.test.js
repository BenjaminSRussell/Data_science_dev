import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PerformanceManager } from '../../src/js/performance/PerformanceManager';

/** Stub the WebGL context detectHardware reads from a canvas (jsdom has none). */
function stubGPU(renderer) {
    const ctx = renderer === undefined ? null : {
        getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 'UNMASKED_RENDERER' }),
        getParameter: () => renderer
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx);
}

/** Stub the CPU/RAM values detectHardware reads from navigator. */
function stubHost({ cores, memory }) {
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: cores, configurable: true });
    Object.defineProperty(navigator, 'deviceMemory', { value: memory, configurable: true });
}

describe('PerformanceManager', () => {
    let manager;

    beforeEach(() => {
        manager = new PerformanceManager();
    });

    afterEach(() => {
        vi.restoreAllMocks();
        delete navigator.hardwareConcurrency;
        delete navigator.deviceMemory;
    });

    describe('detectHardware', () => {
        it('should detect high tier with NVIDIA renderer on a strong host', () => {
            expect(PerformanceManager.classifyRenderer('NVIDIA GeForce GTX')).toBe('high');
            stubGPU('NVIDIA GeForce GTX');
            stubHost({ cores: 8, memory: 8 });
            expect(manager.detectHardware()).toBe('high');
            expect(manager.hardwareTier).toBe('high');
        });

        it('should detect high tier with Intel Iris renderer (#1444)', () => {
            stubGPU('Intel Iris Xe');
            stubHost({ cores: 2, memory: 4 });
            manager.detectHardware();
            expect(manager.hardwareTier).toBe('high');
        });

        it('should detect medium tier with plain Intel renderer', () => {
            stubGPU('Intel HD Graphics 620');
            stubHost({ cores: 2, memory: 4 });
            manager.detectHardware();
            expect(manager.hardwareTier).toBe('medium');
        });

        it('should detect low tier with no WebGL support on a weak host', () => {
            stubGPU(undefined);
            stubHost({ cores: 2, memory: 4 });
            manager.detectHardware();
            expect(manager.hardwareTier).toBe('low');
        });

        it('should lift no-WebGL to medium by one step on a strong host', () => {
            stubGPU(undefined);
            stubHost({ cores: 8, memory: 8 });
            manager.detectHardware();
            expect(manager.hardwareTier).toBe('medium');
        });

        it('should hold a strong GPU back to medium when memory is under 4GB', () => {
            stubGPU('NVIDIA GeForce GTX');
            stubHost({ cores: 8, memory: 2 });
            manager.detectHardware();
            expect(manager.hardwareTier).toBe('medium');
        });
    });

    describe('autoOptimize', () => {
        it('should not change quality from auto to low if FPS is high', () => {
            manager.fps = 60;
            manager.autoOptimize();
            expect(manager.quality).toBe('auto');
        });

        it('should drop the effective level to low if FPS is low, staying in auto mode', () => {
            manager.fps = 20;
            manager.autoOptimize();
            expect(manager.level).toBe('low');
            expect(manager.quality).toBe('auto'); // #2090
        });

        it('keeps adjusting after the first optimization (#60)', () => {
            manager.fps = 20;
            manager.autoOptimize();
            expect(manager.level).toBe('low');

            manager.fps = 60;
            manager.autoOptimize();
            expect(manager.level).toBe('medium');
        });
    });

    describe('monitor', () => {
        it('should cap fpsHistory at 60 entries', () => {
            for (let i = 0; i < 70; i++) {
                manager.recordSample(i);
            }
            expect(manager.fpsHistory.length).toBe(60);
            expect(manager.fpsHistory[0]).toBe(10);
        });

        it('should calculate average FPS correctly', () => {
            manager.fpsHistory = [30, 30, 30, 30];
            expect(manager.getAverageFPS()).toBe(30);

            manager.fpsHistory = [20, 40];
            expect(manager.getAverageFPS()).toBe(30);
        });
    });

    describe('setQuality', () => {
        it('should reject unknown quality level', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const before = manager.quality;
            manager.setQuality('unknown');
            expect(warn).toHaveBeenCalled();
            expect(manager.quality).toBe(before);
        });
    });

    describe('showPerformanceWarning', () => {
        it('should return critical warning for very low FPS', () => {
            manager.fps = 15;
            expect(manager.showPerformanceWarning()).toEqual({
                level: 'critical',
                message: 'Performance is very low. Consider reducing quality settings.'
            });
        });

        it('should return warning for low FPS', () => {
            manager.fps = 25;
            expect(manager.showPerformanceWarning()).toEqual({
                level: 'warning',
                message: 'Performance is low. You may want to reduce quality settings.'
            });
        });

        it('should return no warning for sufficient FPS', () => {
            manager.fps = 35;
            expect(manager.showPerformanceWarning()).toBeNull();
        });
    });
});
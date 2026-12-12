/**
 * Parity: UIUpdater.updateCareerScreen stage progress fill, active-project path (#3077).
 * Method harness on jsdom: the live and frozen methods render the active-project view for
 * the same stub `this` (projectSystem, game handlers, updateWorkplacePanel no-op). The fill
 * percentage is computed in Rust (stagePercent); JS keeps the stage lookup, the text
 * writes and the button wiring. Seeded progress and maximum values (zero, negative, NaN,
 * string, over 100%) must leave identical markup and fill width.
 */
import { describe, it, expect } from 'vitest';
import { UIUpdater as RefUI } from './reference/UIUpdater.js';
import { UIUpdater as LiveUI } from '../../src/js/ui/UIUpdater.js';

const MARKUP = `
  <div id="active-project-container" class="hidden"></div>
  <div id="contracts-grid"></div>
  <div id="active-project-title"></div>
  <div id="active-project-stage"></div>
  <div id="current-stage-name"></div>
  <div id="current-stage-desc"></div>
  <div id="project-progress-fill"></div>
  <button id="btn-work-project"></button>
  <button id="btn-cancel-project"></button>`;

function prng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const ODD = [NaN, 0, -20, '40', undefined];

function render(Cls, progress, maxProgress) {
    document.body.innerHTML = MARKUP;
    const ps = {
        activeProject: {
            title: 'Pipeline',
            currentStageIndex: 0,
            stages: [{ name: 'Build', description: 'Wire it up', maxProgress }],
            stageProgress: progress
        },
        availableContracts: []
    };
    // UIUpdater exposes gameState as a getter, so the stub `this` is a plain object
    const ui = {
        gameState: { projectSystem: ps },
        game: { handleWorkOnProject() {}, handleCancelProject() {} },
        updateWorkplacePanel() {}
    };
    Cls.prototype.updateCareerScreen.call(ui);
    return document.body.innerHTML;
}

describe('UIUpdater.updateCareerScreen stage fill parity', () => {
    it('writes the same active-project markup as the original JS across seeded stages', () => {
        const r = prng(77);
        for (let i = 0; i < 300; i++) {
            const max = r() < 0.85 ? Math.round(r() * 20000) / 100 - 20 : ODD[Math.floor(r() * ODD.length)];
            const progress = r() < 0.85 ? Math.round(r() * 30000) / 100 - 30 : ODD[Math.floor(r() * ODD.length)];
            expect(render(LiveUI, progress, max)).toBe(render(RefUI, progress, max));
        }
    });
});

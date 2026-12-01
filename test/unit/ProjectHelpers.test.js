import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  handleStartProject,
  handleWorkOnProject,
  startWorkingSession,
  finishWorkingSession,
  simulateWorkTick
} from '../../src/js/helpers/ProjectHelpers';

const WORK_DOM = `
  <div id="working-overlay" class="hidden">
    <button id="btn-stop-work">Stop Work</button>
    <div id="work-progress-fill"></div>
    <div id="work-progress-text"></div>
    <div id="work-time-passed"></div>
  </div>
`;

describe('ProjectHelpers', () => {
  let game;

  beforeEach(() => {
    document.body.innerHTML = WORK_DOM;
    game = {
      projectSystem: {
        activeProject: { title: 'Test Project' },
        startProject: vi.fn(),
        workOnProject: vi.fn(),
        checkProgress: vi.fn()
      },
      timeManager: {
        hasEnergy: vi.fn(() => true),
        useEnergy: vi.fn()
      },
      uiUpdater: {
        updateCareerScreen: vi.fn(),
        updateAllUI: vi.fn()
      },
      audioManager: { play: vi.fn() },
      characterStats: {
        getStat: vi.fn(() => 10),
        getTotalBonuses: vi.fn(() => ({ taskSpeed: 0 }))
      },
      showToast: vi.fn(),
      showError: vi.fn(),
      handleTimeAdvance: vi.fn()
    };
  });

  describe('handleStartProject', () => {
    it('should show success toast and update career screen on success', () => {
      game.projectSystem.startProject.mockReturnValue({ success: true, project: { title: 'Test Project' } });

      handleStartProject(game, 'c1');

      expect(game.projectSystem.startProject).toHaveBeenCalledWith('c1');
      expect(game.showToast).toHaveBeenCalledWith('Accepted Contract: Test Project', 'success');
      expect(game.uiUpdater.updateCareerScreen).toHaveBeenCalled();
    });

    it('should show the failure reason and leave the career screen alone on failure', () => {
      game.projectSystem.startProject.mockReturnValue({ success: false, reason: 'Not qualified' });

      handleStartProject(game, 'c1');

      expect(game.showError).toHaveBeenCalledWith('Not qualified');
      expect(game.uiUpdater.updateCareerScreen).not.toHaveBeenCalled();
    });
  });

  describe('handleWorkOnProject', () => {
    it('should show error and not spend energy if not enough energy', () => {
      game.timeManager.hasEnergy.mockReturnValue(false);

      handleWorkOnProject(game);

      expect(game.showError).toHaveBeenCalledWith('You are too exhausted to code. Go sleep!');
      expect(game.timeManager.useEnergy).not.toHaveBeenCalled();
      expect(game.workSession).toBeUndefined();
    });

    it('should use 15 energy and start a 3-hour session if enough energy', () => {
      handleWorkOnProject(game);

      expect(game.timeManager.hasEnergy).toHaveBeenCalledWith(15);
      expect(game.timeManager.useEnergy).toHaveBeenCalledWith(15);
      expect(game.workSession.active).toBe(true);
      expect(game.workSession.totalTicks).toBe(30);
    });
  });

  describe('simulateWorkTick', () => {
    it('should call workOnProject with intelligence boost', () => {
      simulateWorkTick(game);
      expect(game.projectSystem.workOnProject).toHaveBeenCalledWith(1.0, Math.random);
    });

    it('should call workOnProject with base power if no stats', () => {
      game.characterStats = undefined;
      simulateWorkTick(game);
      expect(game.projectSystem.workOnProject).toHaveBeenCalledWith(0.5, Math.random);
    });
  });

  describe('startWorkingSession', () => {
    it('should create advance button if it does not exist', () => {
      expect(document.getElementById('btn-advance-work')).toBeNull();

      startWorkingSession(game, 3);

      expect(document.getElementById('btn-advance-work')).not.toBeNull();
    });

    it('should reuse an existing advance button', () => {
      document.getElementById('working-overlay').insertAdjacentHTML(
        'beforeend', '<button id="btn-advance-work"></button>'
      );
      const existing = document.getElementById('btn-advance-work');

      startWorkingSession(game, 3);

      expect(document.getElementById('btn-advance-work')).toBe(existing);
    });

    it('should increment currentTick and update progress on click', () => {
      startWorkingSession(game, 3);
      document.getElementById('btn-advance-work').click();

      expect(game.workSession.currentTick).toBe(1);
      expect(game.projectSystem.workOnProject).toHaveBeenCalled();
      // Time only advances once per 3 in-game hours (30 ticks)
      expect(game.handleTimeAdvance).not.toHaveBeenCalled();
      expect(document.getElementById('work-progress-fill').style.width).toBe('3.3333333333333335%');
    });

    it('should advance time once per 3 hours and end the session after all ticks', () => {
      startWorkingSession(game, 3);
      const btn = document.getElementById('btn-advance-work');
      for (let i = 0; i < 30; i++) {
        btn.click();
      }

      expect(game.handleTimeAdvance).toHaveBeenCalledWith(1);
      expect(game.workSession.active).toBe(false);
      expect(document.getElementById('working-overlay').classList.contains('hidden')).toBe(true);
    });
  });

  describe('finishWorkingSession', () => {
    it('should show success toast and play kaching sound on project complete', () => {
      game.projectSystem.checkProgress.mockReturnValue({ status: 'project_complete', reward: 500 });

      finishWorkingSession(game, 30, 30);

      expect(game.showToast).toHaveBeenCalledWith('PROJECT COMPLETE! Earned $500', 'success');
      expect(game.audioManager.play).toHaveBeenCalledWith('kaching');
    });

    it('should show info toast on stage complete', () => {
      game.projectSystem.checkProgress.mockReturnValue({ status: 'stage_complete', nextStage: { name: 'Next Stage' } });

      finishWorkingSession(game, 30, 30);

      expect(game.showToast).toHaveBeenCalledWith('Stage Complete! Next: Next Stage', 'info');
    });
  });
});

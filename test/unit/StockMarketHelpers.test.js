import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { handleArrest, handleServeJailTime, handleBribeGuard } from '../../src/js/helpers/StockMarketHelpers';

describe('StockMarketHelpers', () => {
  let game;

  beforeEach(() => {
    document.body.innerHTML = '<span id="jail-time-left"></span>';
    game = {
      gameState: {
        jailSentence: 0,
        reputation: 0,
        money: 0
      },
      characterStats: {
        modifyEthics: vi.fn()
      },
      screenManager: { showScreen: vi.fn() },
      audioManager: { play: vi.fn() },
      uiUpdater: { updateAllUI: vi.fn(), updateHeatMeter: vi.fn() },
      showToast: vi.fn(),
      handleTimeAdvance: vi.fn()
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('handleArrest', () => {
    it('should set jailSentence to 30, halve reputation, and decrease money by 5000', () => {
      game.gameState.reputation = 7;
      game.gameState.money = 10000;

      handleArrest(game, 'reason');

      expect(game.gameState.jailSentence).toBe(30);
      expect(game.gameState.reputation).toBe(3);
      expect(game.gameState.money).toBe(5000);
      expect(game.screenManager.showScreen).toHaveBeenCalledWith('screen-jail');
      expect(document.getElementById('jail-time-left').textContent).toBe('30 days');
    });

    it('should cap the fine at the money the player has', () => {
      game.gameState.reputation = 7;
      game.gameState.money = 4000;

      handleArrest(game, 'reason');

      expect(game.gameState.jailSentence).toBe(30);
      expect(game.gameState.reputation).toBe(3);
      expect(game.gameState.money).toBe(0);
    });
  });

  describe('handleServeJailTime', () => {
    it('should free player immediately if jailSentence is 0', () => {
      game.gameState.jailSentence = 0;

      handleServeJailTime(game);

      expect(game.gameState.jailSentence).toBe(0);
      expect(game.screenManager.showScreen).toHaveBeenCalledWith('screen-game');
      expect(game.showToast).toHaveBeenCalledWith('You are free to go!', 'success');
      expect(game.handleTimeAdvance).not.toHaveBeenCalled();
    });

    it('should decrement jailSentence by 1 and show served time message if jailSentence is 1', () => {
      game.gameState.jailSentence = 1;

      handleServeJailTime(game);

      expect(game.gameState.jailSentence).toBe(0);
      expect(game.showToast).toHaveBeenCalledWith('You served your time.', 'info');
      expect(game.screenManager.showScreen).toHaveBeenCalledWith('screen-game');
      expect(game.handleTimeAdvance).toHaveBeenCalledWith(6);
    });

    it('should decrement jailSentence by 1 and not show completion message if jailSentence is greater than 1', () => {
      game.gameState.jailSentence = 5;

      handleServeJailTime(game);

      expect(game.gameState.jailSentence).toBe(4);
      expect(game.showToast).not.toHaveBeenCalled();
      expect(game.handleTimeAdvance).toHaveBeenCalledWith(6);
    });
  });

  describe('handleBribeGuard', () => {
    beforeEach(() => {
      game.gameState.jailSentence = 30;
    });

    it('should show info message if the player is not in jail', () => {
      game.gameState.jailSentence = 0;
      game.gameState.money = 10000;

      handleBribeGuard(game);

      expect(game.showToast).toHaveBeenCalledWith("You're not in jail!", 'info');
      expect(game.gameState.money).toBe(10000);
    });

    it('should show error message if money is less than 5000', () => {
      game.gameState.money = 4000;

      handleBribeGuard(game);

      expect(game.showToast).toHaveBeenCalledWith('Not enough money!', 'error');
      expect(game.gameState.jailSentence).toBe(30);
      expect(game.gameState.money).toBe(4000);
      expect(game.characterStats.modifyEthics).not.toHaveBeenCalled();
    });

    it('should successfully bribe guard and reset jailSentence', () => {
      game.gameState.money = 10000;
      vi.spyOn(Math, 'random').mockReturnValue(0.7);

      handleBribeGuard(game);

      expect(game.gameState.jailSentence).toBe(0);
      expect(game.gameState.money).toBe(5000);
      expect(game.characterStats.modifyEthics).toHaveBeenCalledWith(-10);
      expect(game.screenManager.showScreen).toHaveBeenCalledWith('screen-game');
    });

    it('should fail to bribe guard and increase jailSentence by 7', () => {
      game.gameState.money = 10000;
      vi.spyOn(Math, 'random').mockReturnValue(0.3);

      handleBribeGuard(game);

      expect(game.gameState.jailSentence).toBe(37);
      expect(game.gameState.money).toBe(5000);
      expect(game.characterStats.modifyEthics).not.toHaveBeenCalled();
      expect(game.showToast).toHaveBeenCalledWith('Bribe failed! Sentence extended.', 'error');
    });
  });
});

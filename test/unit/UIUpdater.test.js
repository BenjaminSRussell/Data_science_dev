import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { UIUpdater } from '../../src/js/ui/UIUpdater.js';

describe('UIUpdater', () => {
    let uiUpdater;
    let mockGame;
    let mockGameState;
    let mockBank;
    let mockElements;

    beforeEach(() => {
        mockGameState = {
            bank: {},
            reputation: 0,
            money: 0
        };
        mockGame = {
            gameState: mockGameState
        };
        mockBank = {
            creditScore: 500
        };
        mockGameState.reputation = 10;
        mockGameState.money = 100;

        // updateBankScreen looks these up by id, so each mock needs its id set
        mockElements = {};
        ['bank-savings-balance', 'bank-loan-balance', 'bank-credit-score', 'bank-loan-limit', 'bank-net-worth']
            .forEach(key => {
                const el = document.createElement('div');
                el.id = key;
                mockElements[key] = el;
                document.body.appendChild(el);
            });

        uiUpdater = new UIUpdater(mockGame);
    });

    afterEach(() => {
        Object.keys(mockElements).forEach(key => {
            mockElements[key].remove();
        });
    });

    it('should return immediately if no gameState.bank', () => {
        mockGameState.bank = undefined;
        uiUpdater.updateBankScreen();
        expect(mockElements['bank-loan-limit'].textContent).toBe('');
        expect(mockElements['bank-net-worth'].textContent).toBe('');
    });

    it('should default creditScore to 500 if missing', () => {
        delete mockGameState.bank.creditScore;
        mockGameState.bank.savings = 50;
        mockGameState.bank.loan = 200;

        uiUpdater.updateBankScreen();
        expect(mockElements['bank-credit-score'].textContent).toBe('500');
        // limit = 1000 + reputation(10) * 100 = 2000, scaled by 500/500, less the loan
        expect(mockElements['bank-loan-limit'].textContent).toBe('$1,800');
        // money(100) + savings(50) - loan(200)
        expect(mockElements['bank-net-worth'].textContent).toBe('-$50');
    });

    it('should compute remaining credit from reputation and credit score', () => {
        mockGameState.bank = mockBank;
        mockGameState.bank.savings = 50;
        mockGameState.bank.loan = 200;

        uiUpdater.updateBankScreen();
        expect(mockElements['bank-loan-limit'].textContent).toBe('$1,800');
        expect(mockElements['bank-net-worth'].textContent).toBe('-$50');
    });

    it('should show a negative net worth when loans exceed cash and savings', () => {
        mockGameState.bank = mockBank;
        mockGameState.money = 0;
        mockGameState.bank.savings = 0;
        mockGameState.bank.loan = 50;

        uiUpdater.updateBankScreen();
        expect(mockElements['bank-net-worth'].textContent).toBe('-$50');
    });

    it('should render bank savings and loan as $0 when both are 0', () => {
        mockGameState.bank = mockBank;
        mockGameState.bank.savings = 0;
        mockGameState.bank.loan = 0;

        uiUpdater.updateBankScreen();
        expect(mockElements['bank-savings-balance'].textContent).toBe('$0');
        expect(mockElements['bank-loan-balance'].textContent).toBe('$0');
    });
});

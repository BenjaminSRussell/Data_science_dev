/**
 * QuotronTicker Unit Tests
 * Tests DOM construction, scroll animation, and start/stop lifecycle
 */

import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { JSDOM } from 'jsdom';
import { QuotronTicker } from '../../src/js/game/QuotronTicker.js';

let dom;

beforeAll(() => {
    dom = new JSDOM(`
        <!DOCTYPE html>
        <html>
        <body>
            <div id="ticker"></div>
        </body>
        </html>
    `);
    global.window = dom.window;
    global.document = dom.window.document;
});

beforeEach(() => {
    // Clear the ticker container before each test
    const tickerContainer = document.getElementById('ticker');
    if (tickerContainer) {
        tickerContainer.innerHTML = '';
    }
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

/** One row as StockMarket.getRecentChanges() returns it */
function quote(ticker, changePct, market = 'NYSE') {
    return { ticker, name: ticker, price: 100, change: 0, changePct, market, volume: 1 };
}

describe('QuotronTicker', () => {
    it('should log an error if the container does not exist', () => {
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        new QuotronTicker('missing-id', {});
        expect(consoleSpy).toHaveBeenCalledWith('QuotronTicker: Container missing-id not found');
    });

    it('should initialize the ticker container and structure', () => {
        const mockStockMarket = {
            getRecentChanges: vi.fn(() => [quote('AAPL', 0.025)]),
        };
        new QuotronTicker('ticker', mockStockMarket);
        const tickerContainer = document.querySelector('.quotron-ticker-container');
        expect(tickerContainer).toBeTruthy();
        expect(tickerContainer.querySelector('.quotron-ticker-scroll')).toBeTruthy();
        expect(tickerContainer.querySelector('.quotron-ticker-content')).toBeTruthy();
    });

    it('should update with recent changes and apply correct classes', () => {
        const mockStockMarket = {
            getRecentChanges: vi.fn(() => [
                quote('AAPL', 0.025),
                quote('GOOGL', -0.012),
            ]),
        };
        const ticker = new QuotronTicker('ticker', mockStockMarket);
        ticker.update();
        const items = document.querySelectorAll('.quotron-ticker-item');
        expect(items.length).toBe(4); // 2x items.length for seamless loop
        expect(items[0].textContent).toContain('AAPL');
        // The direction class sits on the change span inside each row
        expect(items[0].querySelector('.ticker-change').classList.contains('positive')).toBe(true);
        expect(items[1].textContent).toContain('GOOGL');
        expect(items[1].querySelector('.ticker-change').classList.contains('negative')).toBe(true);
    });

    it('should be a no-op when stockMarket is falsy', () => {
        const ticker = new QuotronTicker('ticker', null);
        expect(() => ticker.update()).not.toThrow();
        expect(document.querySelectorAll('.quotron-ticker-item').length).toBe(0);
    });

    it('should start and stop the animation loop', () => {
        const mockStockMarket = {
            getRecentChanges: vi.fn(() => [quote('AAPL', 0.025)]),
        };
        const requestAnimationFrameSpy = vi.fn(() => 42); // frame id
        const cancelAnimationFrameSpy = vi.fn();
        vi.stubGlobal('requestAnimationFrame', requestAnimationFrameSpy);
        vi.stubGlobal('cancelAnimationFrame', cancelAnimationFrameSpy);

        const ticker = new QuotronTicker('ticker', mockStockMarket);
        ticker.start();
        expect(ticker.isRunning).toBe(true);
        expect(requestAnimationFrameSpy).toHaveBeenCalledTimes(1);

        ticker.start(); // Calling start again while running
        expect(requestAnimationFrameSpy).toHaveBeenCalledTimes(1); // No new loop scheduled

        ticker.stop();
        expect(ticker.isRunning).toBe(false);
        expect(cancelAnimationFrameSpy).toHaveBeenCalledWith(42);
    });

    it('should refresh and restart the animation if not running', () => {
        const mockStockMarket = {
            getRecentChanges: vi.fn(() => [quote('AAPL', 0.025)]),
        };
        vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1));
        vi.stubGlobal('cancelAnimationFrame', vi.fn());
        const ticker = new QuotronTicker('ticker', mockStockMarket);
        ticker.stop();
        const startSpy = vi.spyOn(ticker, 'start');
        ticker.refresh();
        expect(startSpy).toHaveBeenCalled();
        expect(ticker.isRunning).toBe(true);
        ticker.stop();
    });
});

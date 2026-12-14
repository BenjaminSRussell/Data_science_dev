/**
 * QuotronTicker.js
 * Creates a real-time scrolling ticker display for stock market quotes
 * Inspired by Bloomberg terminals and financial news tickers
 */

import {
    quotronChangeStyle,
    quotronChangePercent,
    quotronWrapScroll,
    quotronStepScroll
} from '../wasm/core.js';

export class QuotronTicker {
    constructor(containerId, stockMarket) {
        this.container = document.getElementById(containerId);
        this.stockMarket = stockMarket;
        this.tickerItems = [];
        this.scrollPosition = 0;
        this.animationFrame = null;
        this.isRunning = false;
        this.tickerContent = null;
        this.scrollWrapper = null;
        
        if (!this.container) {
            // Leave a safe, inert instance: update/start/animate all no-op (#108)
            console.error(`QuotronTicker: Container ${containerId} not found`);
            return;
        }
        
        this.init();
    }
    
    init() {
        // Create ticker container
        this.container.innerHTML = '';
        this.container.className = 'quotron-ticker-container';
        
        // Create scrolling wrapper
        this.scrollWrapper = document.createElement('div');
        this.scrollWrapper.className = 'quotron-ticker-scroll';
        this.container.appendChild(this.scrollWrapper);
        
        // Create ticker content
        this.tickerContent = document.createElement('div');
        this.tickerContent.className = 'quotron-ticker-content';
        this.scrollWrapper.appendChild(this.tickerContent);
        
        // Initial update
        this.update();
    }
    
    /**
     * Update ticker with latest stock data
     */
    update() {
        if (!this.stockMarket || !this.tickerContent) return;
        
        const recentChanges = this.stockMarket.getRecentChanges(30);
        this.tickerItems = recentChanges;
        
        // Clear and rebuild ticker content
        this.tickerContent.innerHTML = '';
        
        // Create duplicate content for seamless loop
        const createTickerItems = (items) => {
            items.forEach(item => {
                const tickerItem = document.createElement('div');
                tickerItem.className = 'quotron-ticker-item';
                
                // Rust: quotron_ticker (Number() matches the coercion of the
                // original `changePct >= 0` and `changePct * 100`)
                const changePct = Number(item.changePct);
                const [changeClass, changeSymbol, changeColor] = quotronChangeStyle(changePct);
                
                tickerItem.innerHTML = `
                    <span class="ticker-ticker">${item.ticker}</span>
                    <span class="ticker-price">$${item.price.toFixed(2)}</span>
                    <span class="ticker-change ${changeClass}" style="color: ${changeColor}">
                        ${changeSymbol} ${quotronChangePercent(changePct).toFixed(2)}%
                    </span>
                    <span class="ticker-market">${item.market}</span>
                `;
                
                this.tickerContent.appendChild(tickerItem);
            });
        };
        
        // Add items multiple times for seamless scrolling
        createTickerItems(this.tickerItems);
        createTickerItems(this.tickerItems); // Duplicate for seamless loop
        
        // Reset scroll position if needed (Rust: quotron_ticker::wrap_scroll)
        this.scrollPosition = quotronWrapScroll(this.scrollPosition, this.tickerContent.scrollWidth);
    }
    
    /**
     * Start the scrolling animation
     */
    start() {
        if (this.isRunning || !this.scrollWrapper) return;
        this.isRunning = true;
        this.animate();
    }
    
    /**
     * Stop the scrolling animation
     */
    stop() {
        this.isRunning = false;
        if (this.animationFrame) {
            cancelAnimationFrame(this.animationFrame);
            this.animationFrame = null;
        }
    }

    /**
     * Point the ticker at a different StockMarket (new game / loaded save) (#898)
     */
    setStockMarket(stockMarket) {
        if (stockMarket === this.stockMarket) return;
        this.stockMarket = stockMarket;
        this.scrollPosition = 0;
        this.update();
    }
    
    /**
     * Animation loop for smooth scrolling
     */
    animate() {
        if (!this.isRunning || !this.scrollWrapper) return;

        // Stop once the stock screen is no longer showing; refresh() restarts
        // it when the screen is opened again (#2463)
        const screen = this.container.closest?.('.screen');
        if (!this.container.isConnected || (screen && !screen.classList.contains('active'))) {
            this.stop();
            return;
        }
        
        // Scroll one pixel, back to 0 after one set of items
        // (Rust: quotron_ticker::step_scroll)
        this.scrollPosition = quotronStepScroll(this.scrollPosition, this.tickerContent.scrollWidth);
        
        this.scrollWrapper.scrollLeft = this.scrollPosition;
        
        this.animationFrame = requestAnimationFrame(() => this.animate());
    }
    
    /**
     * Update ticker data and restart animation
     */
    refresh() {
        this.update();
        if (!this.isRunning) {
            this.start();
        }
    }
}

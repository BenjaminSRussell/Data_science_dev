import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { DOMUtils } from '../../src/js/utils/DOMUtils.js';

describe('DOMUtils', () => {
    beforeEach(() => {
        document.body.innerHTML = ''; // Clear body before each test
    });

    afterEach(() => {
        document.body.innerHTML = ''; // Clear body after each test
    });

    describe('createElement', () => {
        it('should create a bare element with no options', () => {
            const element = DOMUtils.createElement('div');
            expect(element.tagName).toBe('DIV');
            expect(element.className).toBe('');
            expect(element.id).toBe('');
            expect(element.textContent).toBe('');
            expect(element.innerHTML).toBe('');
            expect(element.style.cssText).toBe('');
            expect({ ...element.dataset }).toEqual({});
        });

        it('should set className, id, textContent, attributes, style, dataset and listeners', () => {
            const onClick = vi.fn();
            const options = {
                className: 'test-class',
                id: 'test-id',
                textContent: 'Hello',
                attributes: { 'data-test': 'value' },
                style: { color: 'red', fontSize: '16px' },
                dataset: { key: 'value' },
                listeners: { click: onClick }
            };
            const element = DOMUtils.createElement('div', options);

            expect(element.className).toBe('test-class');
            expect(element.id).toBe('test-id');
            expect(element.textContent).toBe('Hello');
            expect(element.getAttribute('data-test')).toBe('value');
            expect(element.style.color).toBe('red');
            expect(element.style.fontSize).toBe('16px');
            expect(element.dataset.key).toBe('value');
            element.click();
            expect(onClick).toHaveBeenCalledTimes(1);
        });

        it('should set innerHTML (applied after textContent, so it replaces it)', () => {
            const element = DOMUtils.createElement('div', {
                textContent: 'Hello',
                innerHTML: '<span>World</span>'
            });
            expect(element.innerHTML).toBe('<span>World</span>');
            expect(element.textContent).toBe('World');
        });
    });

    describe('createContainer', () => {
        it('should create a container with string children', () => {
            const container = DOMUtils.createContainer({}, 'Hello', ' ', 'World');
            expect(container.tagName).toBe('DIV');
            expect(container.textContent).toBe('Hello World');
        });

        it('should create a container with DOM-node children', () => {
            const child1 = document.createElement('span');
            child1.textContent = 'Hello';
            const child2 = document.createElement('span');
            child2.textContent = 'World';
            const container = DOMUtils.createContainer({}, child1, child2);
            expect(container.tagName).toBe('DIV');
            expect(container.children.length).toBe(2);
            expect(container.children[0].textContent).toBe('Hello');
            expect(container.children[1].textContent).toBe('World');
        });

        it('should skip falsy children', () => {
            const container = DOMUtils.createContainer({}, 'Hello', null, undefined, false, ' ', 'World');
            expect(container.tagName).toBe('DIV');
            expect(container.textContent).toBe('Hello World');
        });
    });
});
/**
 * Every stylesheet in src/styles must parse with no unclosed block. An unclosed rule makes the
 * browser drop everything after it in the bundle (playtest round 7 found main.css and
 * game-panels.css doing this, which silently removed about 600 lines of styles). postcss is the
 * same parser Vite uses, so a failure here is a failure in the built game.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import postcss from 'postcss';

const STYLES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/styles');

describe('stylesheets parse', () => {
    const files = readdirSync(STYLES).filter(f => f.endsWith('.css'));

    it('finds the stylesheets', () => {
        expect(files.length).toBeGreaterThan(5);
    });

    for (const file of files) {
        it(`${file} has no unclosed or malformed rules`, () => {
            const css = readFileSync(path.join(STYLES, file), 'utf8');
            expect(() => postcss.parse(css, { from: file })).not.toThrow();
        });
    }
});

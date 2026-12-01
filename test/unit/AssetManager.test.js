import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AssetManager } from '../../src/js/assets/AssetManager';
import { isAssetMissing } from '../../src/js/assets/MissingAssetBlocklist';

describe('AssetManager', () => {
    let assetManager;

    beforeEach(() => {
        assetManager = new AssetManager();
    });

    describe('countAssets', () => {
        it('should count assets in a minimal fixture', () => {
            const obj = { a: 'x', b: { c: 'y', d: 'z' } };
            expect(assetManager.countAssets(obj)).toBe(3);
        });

        it('should return 0 for an empty object', () => {
            const obj = {};
            expect(assetManager.countAssets(obj)).toBe(0);
        });

        it('should count assets in the real getAssetManifest', () => {
            const manifest = assetManager.getAssetManifest();
            expect(assetManager.countAssets(manifest)).toBeGreaterThan(50);
        });
    });

    describe('getAsset', () => {
        it('should retrieve an asset by key', () => {
            assetManager.assets.set('test.key', 'value');
            expect(assetManager.getAsset('test.key')).toBe('value');
        });

        it('should return null for an unset key', () => {
            expect(assetManager.getAsset('unset.key')).toBeNull();
        });
    });

    describe('getLocationBackground', () => {
        it('should prefer a loaded background asset', () => {
            assetManager.assets.set('backgrounds.locations.home', 'loaded.png');
            expect(assetManager.getLocationBackground('home')).toBe('loaded.png');
        });

        it('should fall back to the manifest backdrop path when nothing is loaded', () => {
            expect(assetManager.getLocationBackground('home')).toEqual({
                src: '/assets/backgrounds/locations/home/home_backdrop_00.png',
                fallback: true
            });
        });

        it('should return null for an unknown location', () => {
            expect(assetManager.getLocationBackground('no_such_location')).toBeNull();
        });
    });

    describe('loadImage', () => {
        it('should resolve immediately with a placeholder for a blocklisted src', async () => {
            const src = '/assets/characters/emotions/excited.png';
            expect(isAssetMissing(src)).toBe(true);

            const img = await assetManager.loadImage(src, 'blocklisted.key');
            expect(assetManager.assets.get('blocklisted.key')).toBe(img);
            expect(img.src).toMatch(/^data:image\/svg\+xml/);
            expect(assetManager.loadedAssets).toBe(1);
            expect(assetManager.loadProgress).toBe(100);
        });

        it('should store the image and resolve it on onload', async () => {
            const src = '/assets/non-blocklisted/image.png';
            const key = 'non-blocklisted.key';
            const mockImage = { onload: null, onerror: null };
            vi.stubGlobal('Image', vi.fn(function () { return mockImage; }));

            const pending = assetManager.loadImage(src, key);
            mockImage.onload();

            await expect(pending).resolves.toBe(mockImage);
            expect(assetManager.assets.get(key)).toBe(mockImage);
            expect(assetManager.loadedAssets).toBe(1);
            expect(mockImage.src).toBe(src);
            vi.unstubAllGlobals();
        });

        it('should resolve null and not store the image on onerror', async () => {
            const src = '/assets/non-blocklisted/image.png';
            const key = 'non-blocklisted.key';
            const mockImage = { onload: null, onerror: null };
            vi.stubGlobal('Image', vi.fn(function () { return mockImage; }));

            const pending = assetManager.loadImage(src, key);
            mockImage.onerror();

            await expect(pending).resolves.toBeNull();
            expect(assetManager.assets.has(key)).toBe(false);
            expect(assetManager.loadedAssets).toBe(1);
            vi.unstubAllGlobals();
        });
    });

    describe('loadAssets', () => {
        it('should request every manifest entry through loadImage', async () => {
            const manifest = { ui: { close: '/assets/ui/close.png', open: '/assets/ui/open.png' } };
            const spy = vi.spyOn(assetManager, 'loadImage').mockResolvedValue(null);

            await assetManager.loadAssets(manifest);

            expect(spy).toHaveBeenCalledTimes(2);
            expect(spy).toHaveBeenCalledWith('/assets/ui/close.png', 'ui.close');
            expect(spy).toHaveBeenCalledWith('/assets/ui/open.png', 'ui.open');
        });
    });
});

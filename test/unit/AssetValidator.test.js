import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AssetValidator } from '../../src/js/dev/AssetValidator.js';

describe('AssetValidator', () => {
  let mockGame;
  let assetValidator;

  beforeEach(() => {
    mockGame = {
      assetManager: {
        getAssetManifest: vi.fn(() => ({})),
      },
    };
    assetValidator = new AssetValidator(mockGame);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  describe('getSpritePaths', () => {
    it('returns no paths when the manifest has no character sprites', () => {
      expect(assetValidator.getSpritePaths()).toEqual([]);
    });

    it('returns unique sprite sheet and base/walk/idle paths from the manifest', () => {
      mockGame.assetManager.getAssetManifest.mockReturnValue({
        characters: {
          spriteSheets: {
            a: { url: 'path/to/sprite1.png' },
            b: { url: 'path/to/sprite2.png' },
          },
          base: 'path/to/sprite1.png',
        },
      });
      const paths = assetValidator.getSpritePaths();
      expect(paths).toHaveLength(2);
      expect(paths).toContain('path/to/sprite1.png');
      expect(paths).toContain('path/to/sprite2.png');
    });
  });

  describe('getImagePaths', () => {
    it('honours the limit when more images are present', () => {
      mockGame.assetManager.getAssetManifest.mockReturnValue({
        backgrounds: Array.from({ length: 25 }, (_, i) => `background_${i}.png`),
      });
      const paths = assetValidator.getImagePaths(20);
      expect(paths).toHaveLength(20);
    });

    it('returns paths from backgrounds objects', () => {
      mockGame.assetManager.getAssetManifest.mockReturnValue({
        backgrounds: [{ url: 'background_url_1.png' }, { url: 'background_url_2.png' }],
      });
      const paths = assetValidator.getImagePaths();
      expect(paths).toHaveLength(2);
      expect(paths).toContain('background_url_1.png');
      expect(paths).toContain('background_url_2.png');
    });
  });

  describe('getAudioPaths', () => {
    it('returns an empty array when audioManager is undefined', () => {
      expect(assetValidator.getAudioPaths()).toEqual([]);
    });

    it('returns track urls from the audioManager', () => {
      mockGame.audioManager = {
        getTrackUrls: vi.fn(() => ['sound_url_1', 'sound_url_2']),
      };
      const paths = assetValidator.getAudioPaths();
      expect(paths).toHaveLength(2);
      expect(paths).toContain('sound_url_1');
      expect(paths).toContain('sound_url_2');
    });
  });

  describe('validateAll', () => {
    it('validates sprites, images, and audio and sums results', async () => {
      const validateSpritesSpy = vi.spyOn(assetValidator, 'validateSprites')
        .mockResolvedValue({ total: 10, loaded: 8, failed: 2 });
      const validateImagesSpy = vi.spyOn(assetValidator, 'validateImages')
        .mockResolvedValue({ total: 5, loaded: 3, failed: 2 });
      const validateAudioSpy = vi.spyOn(assetValidator, 'validateAudio')
        .mockResolvedValue({ total: 7, loaded: 5, failed: 2 });

      const results = await assetValidator.validateAll();
      expect(results.total).toBe(22);
      expect(results.loaded).toBe(16);
      expect(results.failed).toBe(6);

      expect(validateSpritesSpy).toHaveBeenCalledTimes(1);
      expect(validateImagesSpy).toHaveBeenCalledTimes(1);
      expect(validateAudioSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('validateImage', () => {
    // Minimal Image stand-in: `outcome` decides how the src assignment settles.
    function makeImageClass(outcome) {
      return class FakeImage {
        constructor() {
          this.width = 0;
          this.height = 0;
          this.onload = null;
          this.onerror = null;
        }
        set src(_value) {
          if (outcome === 'load') {
            this.width = 100;
            this.height = 200;
            this.onload();
          } else if (outcome === 'error') {
            this.onerror();
          }
        }
      };
    }

    it('resolves with loaded=true, width, and height on successful load', async () => {
      vi.stubGlobal('Image', makeImageClass('load'));
      const result = await assetValidator.validateImage('ok.png');
      expect(result).toEqual({ loaded: true, width: 100, height: 200 });
    });

    it('resolves with loaded=false and error on load failure', async () => {
      vi.stubGlobal('Image', makeImageClass('error'));
      const result = await assetValidator.validateImage('bad.png');
      expect(result).toEqual({ loaded: false, error: 'Load failed' });
    });

    it('resolves with loaded=false and error on timeout', async () => {
      vi.useFakeTimers();
      vi.stubGlobal('Image', makeImageClass('never'));
      const pending = assetValidator.validateImage('slow.png');
      vi.advanceTimersByTime(5000);
      await expect(pending).resolves.toEqual({ loaded: false, error: 'Timeout' });
    });
  });
});

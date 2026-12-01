import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ComprehensiveSpriteSystem } from '../../src/js/assets/ComprehensiveSpriteSystem.js';
import { emotionSpriteMapper } from '../../src/js/characters/EmotionSpriteMapper.js';
import { bodyLanguageMapper } from '../../src/js/characters/BodyLanguageMapper.js';

describe('ComprehensiveSpriteSystem', () => {
  let spriteSystem;

  beforeEach(() => {
    spriteSystem = new ComprehensiveSpriteSystem();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('getSprite(key)', () => {
    it('returns sprite if key is loaded', () => {
      const key = 'sprite1';
      const sprite = { img: {} };
      spriteSystem.loadedSprites.set(key, sprite);
      expect(spriteSystem.getSprite(key)).toBe(sprite);
    });

    it('returns null if key is not loaded', () => {
      expect(spriteSystem.getSprite('nonExistentSprite')).toBeNull();
    });
  });

  describe('getEmotionSprite(emotion)', () => {
    it('returns sprite stored under the emotion key', () => {
      const sprite = { img: {} };
      spriteSystem.loadedSprites.set('emotion_happy', sprite);
      expect(spriteSystem.getEmotionSprite('happy')).toBe(sprite);
    });

    it('returns null if emotion is not loaded', () => {
      expect(spriteSystem.getEmotionSprite('nonExistentEmotion')).toBeNull();
    });
  });

  describe('getBodyLanguageSprite(pose)', () => {
    it('returns sprite stored under the pose key', () => {
      const sprite = { img: {} };
      spriteSystem.loadedSprites.set('pose_standing', sprite);
      expect(spriteSystem.getBodyLanguageSprite('standing')).toBe(sprite);
    });

    it('returns null if pose is not loaded', () => {
      expect(spriteSystem.getBodyLanguageSprite('nonExistentPose')).toBeNull();
    });
  });

  describe('isSpriteLoaded(key)', () => {
    it('returns true if key is loaded', () => {
      const key = 'sprite1';
      spriteSystem.loadedSprites.set(key, { img: {} });
      expect(spriteSystem.isSpriteLoaded(key)).toBe(true);
    });

    it('returns false if key is not loaded', () => {
      expect(spriteSystem.isSpriteLoaded('nonExistentSprite')).toBe(false);
    });
  });

  describe('getAllEmotions() / getAllPoses()', () => {
    it('delegates to the emotion and body language mappers', () => {
      expect(spriteSystem.getAllEmotions()).toEqual(emotionSpriteMapper.getAllEmotions());
      expect(spriteSystem.getAllPoses()).toEqual(bodyLanguageMapper.getAllPoses());
    });
  });

  describe('getLoadProgress()', () => {
    const total = emotionSpriteMapper.getAllEmotions().length + bodyLanguageMapper.getAllPoses().length;

    it('returns 0 when no sprites are loaded', () => {
      expect(spriteSystem.getLoadProgress()).toBe(0);
    });

    it('returns the loaded share of all emotions and poses', () => {
      spriteSystem.loadedSprites.set('emotion_happy', { img: {} });
      spriteSystem.loadedSprites.set('pose_standing', { img: {} });
      expect(spriteSystem.getLoadProgress()).toBeCloseTo((2 / total) * 100);
    });
  });

  describe('getCombinedSprite(emotion, pose)', () => {
    it('returns null if emotion sprite is not loaded', () => {
      spriteSystem.loadedSprites.set('pose_standing', { img: {} });
      expect(spriteSystem.getCombinedSprite('nonExistentEmotion', 'standing')).toBeNull();
    });

    it('returns null if pose sprite is not loaded', () => {
      spriteSystem.loadedSprites.set('emotion_happy', { img: {} });
      expect(spriteSystem.getCombinedSprite('happy', 'nonExistentPose')).toBeNull();
    });

    it('combines sprites into a canvas and caches the result', () => {
      spriteSystem.loadedSprites.set('emotion_happy', { img: {} });
      spriteSystem.loadedSprites.set('pose_standing', { img: {} });

      const ctx = { drawImage: vi.fn(), globalAlpha: 1 };
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx);

      const combinedSprite = spriteSystem.getCombinedSprite('happy', 'standing');
      expect(ctx.drawImage).toHaveBeenCalledTimes(2);
      expect(combinedSprite).toBeInstanceOf(HTMLCanvasElement);
      expect(combinedSprite).toBe(spriteSystem.spriteCache.get('happy_standing'));

      // A second request is served from the cache without drawing again
      expect(spriteSystem.getCombinedSprite('happy', 'standing')).toBe(combinedSprite);
      expect(ctx.drawImage).toHaveBeenCalledTimes(2);
    });
  });

  describe('initialize()', () => {
    it('loads emotions, poses and sprite sheets and resolves', async () => {
      const emotions = vi.spyOn(spriteSystem, 'loadEmotionSprites').mockResolvedValue();
      const poses = vi.spyOn(spriteSystem, 'loadBodyLanguageSprites').mockResolvedValue();
      const sheets = vi.spyOn(spriteSystem, 'registerSpriteSheets').mockResolvedValue();
      await expect(spriteSystem.initialize()).resolves.toBeUndefined();
      expect(emotions).toHaveBeenCalled();
      expect(poses).toHaveBeenCalled();
      expect(sheets).toHaveBeenCalled();
    });
  });
});

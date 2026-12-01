import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AudioManager } from '../../src/js/audio/AudioManager.js';

// Track-end and track-error handling is covered through the captured listeners
// of a stubbed Audio element, so no real media is ever loaded.
const makeAudio = () => {
    const listeners = {};
    return {
        volume: 1,
        paused: false,
        play: vi.fn(() => Promise.resolve()),
        pause: vi.fn(),
        load: vi.fn(),
        removeAttribute: vi.fn(),
        addEventListener: vi.fn((type, fn) => {
            listeners[type] = fn;
        }),
        fire: (type) => listeners[type]?.(),
    };
};

describe('AudioManager', () => {
    let audioManager;
    let fadeMsBefore;

    beforeEach(() => {
        fadeMsBefore = AudioManager.FADE_MS;
        // Disable crossfade timers so tests run synchronously
        AudioManager.FADE_MS = 0;
        audioManager = new AudioManager();
        audioManager.musicStations = {
            station1: { name: 'Station 1', tracks: ['track1', 'track2'] },
        };
    });

    afterEach(() => {
        AudioManager.FADE_MS = fadeMsBefore;
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    describe('play(soundName)', () => {
        it('does nothing and returns false when sound is disabled', () => {
            const playToneSpy = vi.spyOn(audioManager, 'playTone');
            audioManager.soundEnabled = false;
            expect(audioManager.play('click')).toBe(false);
            expect(playToneSpy).not.toHaveBeenCalled();
        });

        it('returns false for unknown sound names without playing', () => {
            const playToneSpy = vi.spyOn(audioManager, 'playTone');
            audioManager.soundEnabled = true;
            expect(audioManager.play('unknownSound')).toBe(false);
            expect(playToneSpy).not.toHaveBeenCalled();
        });

        it('plays a known sound as a tone and returns true', () => {
            const playToneSpy = vi.spyOn(audioManager, 'playTone').mockImplementation(() => {});
            expect(audioManager.play('click')).toBe(true);
            expect(playToneSpy).toHaveBeenCalledWith(800, 50);
        });
    });

    describe('playTone(frequency, duration)', () => {
        it('swallows audio context errors instead of throwing', () => {
            vi.stubGlobal('AudioContext', vi.fn(() => {
                throw new Error('Mocked AudioContext Error');
            }));
            expect(() => audioManager.playTone(440, 1000)).not.toThrow();
        });
    });

    describe('toggleSound()', () => {
        it('turns sound on when it was off', () => {
            audioManager.soundEnabled = false;
            expect(audioManager.toggleSound()).toBe(true);
            expect(audioManager.soundEnabled).toBe(true);
        });

        it('turns sound off when it was on', () => {
            audioManager.soundEnabled = true;
            expect(audioManager.toggleSound()).toBe(false);
            expect(audioManager.soundEnabled).toBe(false);
        });
    });

    describe('toggleMusic()', () => {
        it('resumes the current track when turned on', () => {
            audioManager.currentMusic = makeAudio();
            audioManager.musicEnabled = false;
            audioManager.currentStation = 'station1';
            expect(audioManager.toggleMusic()).toBe(true);
            expect(audioManager.currentMusic.play).toHaveBeenCalled();
        });

        it('switches to the default station when turned on while the radio is off', () => {
            const switchSpy = vi.spyOn(audioManager, 'switchStation').mockImplementation(() => {});
            audioManager.currentMusic = null;
            audioManager.musicEnabled = false;
            audioManager.currentStation = 'off';
            audioManager.toggleMusic();
            expect(switchSpy).toHaveBeenCalledWith(AudioManager.DEFAULT_STATION);
        });

        it('pauses the current track when turned off', () => {
            audioManager.currentMusic = makeAudio();
            audioManager.musicEnabled = true;
            audioManager.currentStation = 'station1';
            expect(audioManager.toggleMusic()).toBe(false);
            expect(audioManager.currentMusic.pause).toHaveBeenCalled();
        });
    });

    describe('switchStation(stationId)', () => {
        it('turns the radio off and disables music for "off"', () => {
            audioManager.currentStation = 'station1';
            audioManager.switchStation('off');
            expect(audioManager.musicEnabled).toBe(false);
            expect(audioManager.currentStation).toBe('off');
        });

        it('plays a random track from the new station', () => {
            const playRandomSpy = vi.spyOn(audioManager, 'playRandomTrack').mockImplementation(() => {});
            audioManager.currentStation = 'other';
            audioManager.switchStation('station1');
            expect(audioManager.currentStation).toBe('station1');
            expect(playRandomSpy).toHaveBeenCalledWith(audioManager.musicStations.station1);
        });

        it('does not try to play when the station has no tracks', () => {
            const playRandomSpy = vi.spyOn(audioManager, 'playRandomTrack').mockImplementation(() => {});
            audioManager.musicStations.station1.tracks = [];
            audioManager.currentStation = 'other';
            audioManager.switchStation('station1');
            expect(audioManager.currentStation).toBe('station1');
            expect(playRandomSpy).not.toHaveBeenCalled();
        });
    });

    describe('playRandomTrack(station)', () => {
        it('loads a track from the station under the music asset path', () => {
            const audio = makeAudio();
            const AudioCtor = vi.fn(() => audio);
            vi.stubGlobal('Audio', AudioCtor);
            vi.spyOn(Math, 'random').mockReturnValue(0);
            audioManager.playRandomTrack(audioManager.musicStations.station1);
            expect(AudioCtor).toHaveBeenCalledWith('/assets/audio/music/track1');
            expect(audio.play).toHaveBeenCalled();
        });

        it('plays a different track from the same station when the current one ends', () => {
            const first = makeAudio();
            const second = makeAudio();
            const AudioCtor = vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(second);
            vi.stubGlobal('Audio', AudioCtor);
            vi.spyOn(Math, 'random').mockReturnValue(0);
            const station = audioManager.musicStations.station1;
            audioManager.currentStation = 'station1';
            audioManager.playRandomTrack(station);
            first.fire('ended');
            expect(AudioCtor).toHaveBeenLastCalledWith('/assets/audio/music/track2');
        });

        it('does not replay when music was disabled before the track ended', () => {
            const audio = makeAudio();
            const AudioCtor = vi.fn(() => audio);
            vi.stubGlobal('Audio', AudioCtor);
            vi.spyOn(Math, 'random').mockReturnValue(0);
            const station = audioManager.musicStations.station1;
            audioManager.currentStation = 'station1';
            audioManager.playRandomTrack(station);
            audioManager.musicEnabled = false;
            audio.fire('ended');
            expect(AudioCtor).toHaveBeenCalledTimes(1);
        });

        it('does not replay when the station changed before the track ended', () => {
            const audio = makeAudio();
            const AudioCtor = vi.fn(() => audio);
            vi.stubGlobal('Audio', AudioCtor);
            vi.spyOn(Math, 'random').mockReturnValue(0);
            audioManager.currentStation = 'station1';
            audioManager.playRandomTrack(audioManager.musicStations.station1);
            audioManager.currentStation = 'station2';
            audio.fire('ended');
            expect(AudioCtor).toHaveBeenCalledTimes(1);
        });
    });

    describe('getCurrentStationName()', () => {
        it('returns "Off" when the radio is off', () => {
            audioManager.currentStation = 'off';
            expect(audioManager.getCurrentStationName()).toBe('Off');
        });

        it('returns the station display name for a known station', () => {
            audioManager.currentStation = 'station1';
            expect(audioManager.getCurrentStationName()).toBe('Station 1');
        });

        it('returns "Unknown" for an unknown station', () => {
            audioManager.currentStation = 'unknownStation';
            expect(audioManager.getCurrentStationName()).toBe('Unknown');
        });
    });

    describe('volume setters', () => {
        it('clamps sound volume to [0, 1]', () => {
            audioManager.setSoundVolume(-0.1);
            expect(audioManager.soundVolume).toBe(0);
            audioManager.setSoundVolume(1.1);
            expect(audioManager.soundVolume).toBe(1);
            audioManager.setSoundVolume(0.5);
            expect(audioManager.soundVolume).toBe(0.5);
        });

        it('clamps music volume to [0, 1]', () => {
            audioManager.setMusicVolume(-0.1);
            expect(audioManager.musicVolume).toBe(0);
            audioManager.setMusicVolume(1.1);
            expect(audioManager.musicVolume).toBe(1);
            audioManager.setMusicVolume(0.5);
            expect(audioManager.musicVolume).toBe(0.5);
        });
    });
});

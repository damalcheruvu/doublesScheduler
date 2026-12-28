import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { loadState, saveState } from '../storage';
import { BadmintonManager } from '../scheduler';

const KEY = 'doublesScheduler:v1';

describe('storage', () => {
  // Newer Node versions define an unusable global localStorage that hides jsdom's
  beforeEach(() => {
    const items = new Map();
    vi.stubGlobal('localStorage', {
      getItem: key => items.get(key) ?? null,
      setItem: (key, value) => items.set(key, value),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('restores a list, ticks, settings and a real schedule', () => {
    const manager = new BadmintonManager(1, 2);
    manager.loadPlayers('A\nB\nC\nD\nE');
    manager.generateSchedule();
    const fairnessStats = manager.calculateFairnessStats();
    saveState({
      players: 'A\nB\nC\nD\nE\nF',
      absent: ['f'],
      maxCourts: 1,
      maxRounds: 2,
      result: {
        gamesOnly: manager.gamesOnlySchedule,
        fairnessStats,
        inputKey: 'k',
      },
    });

    const state = loadState();
    expect(state.players).toBe('A\nB\nC\nD\nE\nF');
    expect(state.absent).toEqual(['f']);
    expect([state.maxCourts, state.maxRounds]).toEqual([1, 2]);
    expect(state.result.gamesOnly).toBe(manager.gamesOnlySchedule);
    expect(state.result.fairnessStats.oppositions.allPairs).toEqual(
      fairnessStats.oppositions.allPairs
    );
  });

  it.each(['not json', 'null', '{"maxCourts":99,"absent":3,"result":{}}'])(
    'falls back to defaults for bad data: %s',
    raw => {
      localStorage.setItem(KEY, raw);
      expect(loadState()).toEqual({
        players: '',
        absent: [],
        maxCourts: 4,
        maxRounds: 10,
        result: null,
      });
    }
  );

  it('does not throw when storage is blocked', () => {
    vi.stubGlobal('localStorage', {
      setItem: () => {
        throw new Error('blocked');
      },
    });
    expect(saveState({})).toBe(false);
  });
});

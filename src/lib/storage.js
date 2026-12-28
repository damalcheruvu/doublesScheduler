const STORAGE_KEY = 'doublesScheduler:v1';

const DEFAULT_STATE = {
  players: '',
  absent: [],
  maxCourts: 4,
  maxRounds: 10,
  result: null,
};

const intInRange = (value, min, max, fallback) =>
  Number.isInteger(value) && value >= min && value <= max ? value : fallback;

const isValidResult = result =>
  typeof result?.gamesOnly === 'string' &&
  typeof result.inputKey === 'string' &&
  Array.isArray(result.fairnessStats?.playerStats) &&
  Array.isArray(result.fairnessStats?.oppositions?.allPairs) &&
  Boolean(result.fairnessStats.partnerships);

// Storage can be blocked (private browsing) or hold old data; fall back to defaults
export const loadState = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    return {
      players: typeof saved.players === 'string' ? saved.players : '',
      absent: Array.isArray(saved.absent)
        ? saved.absent.filter(key => typeof key === 'string')
        : [],
      maxCourts: intInRange(saved.maxCourts, 1, 6, DEFAULT_STATE.maxCourts),
      maxRounds: intInRange(saved.maxRounds, 1, 10, DEFAULT_STATE.maxRounds),
      result: isValidResult(saved.result) ? saved.result : null,
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
};

export const saveState = state => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
};

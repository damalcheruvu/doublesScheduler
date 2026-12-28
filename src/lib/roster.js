export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = 25;

// Lists pasted from a message often leave commas around names
export const parseNames = text =>
  text
    .split('\n')
    .map(name => name.replace(/^[\s,]+|[\s,]+$/g, ''))
    .filter(Boolean);

export const nameKey = name => name.toLowerCase();

// `absent` holds name keys, so anyone newly added to the list starts ticked
export const getPresentNames = (names, absent) => {
  const away = new Set(absent);
  return names.filter(name => !away.has(nameKey(name)));
};

export const toggleAbsent = (absent, name) => {
  const key = nameKey(name);
  return absent.includes(key)
    ? absent.filter(k => k !== key)
    : [...absent, key];
};

// Courts only run with four players, so spare players rest even if a court is free
export const countCourtsUsed = (playerCount, maxCourts) =>
  Math.min(Math.floor(playerCount / 4), maxCourts);

export const countResting = (playerCount, maxCourts) =>
  playerCount - countCourtsUsed(playerCount, maxCourts) * 4;

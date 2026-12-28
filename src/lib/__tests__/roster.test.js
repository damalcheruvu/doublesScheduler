import { describe, it, expect } from 'vitest';
import {
  countCourtsUsed,
  countResting,
  getPresentNames,
  parseNames,
  toggleAbsent,
} from '../roster';

describe('roster', () => {
  it('parses names, ignoring blank lines and spaces', () => {
    expect(parseNames(' Appa \n\nKoti\n')).toEqual(['Appa', 'Koti']);
  });

  it('drops commas around names but keeps the name itself', () => {
    expect(parseNames('Asha,\n, Ben ,\n,\nRavi G')).toEqual([
      'Asha',
      'Ben',
      'Ravi G',
    ]);
  });

  it('unticks and re-ticks a player, whatever the case', () => {
    const absent = toggleAbsent([], 'Koti');
    expect(getPresentNames(['Appa', 'KOTI', 'New'], absent)).toEqual([
      'Appa',
      'New',
    ]);
    expect(toggleAbsent(absent, 'koti')).toEqual([]);
  });

  it.each([
    [0, 4, 0],
    [10, 4, 2],
    [16, 4, 0],
    [21, 4, 5],
    [25, 6, 1],
  ])('%i players on %i courts leaves %i resting', (n, courts, resting) => {
    expect(countResting(n, courts)).toBe(resting);
  });

  it.each([
    [3, 4, 0],
    [10, 4, 2],
    [16, 4, 4],
    [25, 4, 4],
  ])('%i players on %i courts uses %i courts', (n, courts, used) => {
    expect(countCourtsUsed(n, courts)).toBe(used);
  });
});

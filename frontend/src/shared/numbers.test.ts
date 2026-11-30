import { describe, expect, it } from 'vitest';
import { minutesText, percent, spaced } from './numbers';

describe('numbers for a person', () => {
  it('writes a percentage whole, with a decimal only under 10%', () => {
    expect(percent(0.8)).toBe('80%');
    expect(percent(0.905)).toBe('91%');
    expect(percent(0.045)).toBe('4.5%');
    expect(percent(0)).toBe('0%');
  });

  it('writes a wait the way a person says it, never as "0.0 min"', () => {
    expect(minutesText(0)).toBe('under 1 min');
    expect(minutesText(30.5)).toBe('31 min');
    expect(minutesText(120)).toBe('2 h');
    expect(minutesText(125.2)).toBe('2 h 5 min');
  });

  it('spaces the thousands', () => {
    expect(spaced(2000000)).toBe('2 000 000');
    expect(spaced(950)).toBe('950');
  });
});

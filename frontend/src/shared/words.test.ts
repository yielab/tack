import { describe, expect, it } from 'vitest';
import { codeWords } from './words';

describe('codeWords', () => {
  it('names a known code in words', () => {
    expect(codeWords('timeout')).toBe('Time ran out');
    expect(codeWords('harness_rejected')).toBe('The agent refused to start');
  });

  it('turns an unknown code into words instead of showing the id', () => {
    expect(codeWords('cmd_build')).toBe('Command build');
    expect(codeWords('tests_deleted')).toBe('Tests deleted');
    expect(codeWords(null)).toBe('');
  });
});

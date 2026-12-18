// tests/example.test.js
import { describe, it, expect } from 'vitest';

describe('Basic sanity check', () => {
  it('should confirm that 1 + 1 equals 2', () => {
    expect(1 + 1).toBe(2);
  });

  it('should confirm that strings concatenate', () => {
    expect('hello' + ' ' + 'world').toBe('hello world');
  });
});
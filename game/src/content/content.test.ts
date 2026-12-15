import { describe, it, expect } from 'vitest';
import { validateContent } from './validate';

describe('content', () => {
  it('has no broken references or missing translations', () => {
    expect(validateContent()).toEqual([]);
  });
});

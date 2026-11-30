import { describe, expect, it } from 'vitest';
import { GRADE_POINTS } from './grading';

describe('GRADE_POINTS', () => {
  it('maps letter grades to their point values', () => {
    expect(GRADE_POINTS.A).toBe(4.0);
    expect(GRADE_POINTS['B+']).toBe(3.5);
    expect(GRADE_POINTS.F).toBe(0.0);
  });
});

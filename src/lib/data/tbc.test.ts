import { describe, expect, it } from 'vitest';
import { TBC_DURATION_SECONDS, TBC_QUESTIONS } from './tbc';

describe('TBC question bank integrity', () => {
	it('contains 10 competency questions with 4 options (A-D) and valid correctKey', () => {
		expect(TBC_DURATION_SECONDS).toBe(1200);
		expect(TBC_QUESTIONS).toHaveLength(10);

		TBC_QUESTIONS.forEach((q, index) => {
			expect(q.id).toBe(index + 1);
			expect(q.category.trim().length).toBeGreaterThan(0);
			expect(q.question.trim().length).toBeGreaterThan(0);
			expect(q.options.map((o) => o.key)).toEqual(['A', 'B', 'C', 'D']);
			q.options.forEach((opt) => {
				expect(opt.text.trim().length).toBeGreaterThan(0);
			});
			expect(['A', 'B', 'C', 'D']).toContain(q.correctKey);
		});
	});
});

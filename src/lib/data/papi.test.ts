import { describe, expect, it } from 'vitest';
import { PAPI_QUESTIONS } from './papi';

describe('PAPI Kostick question bank integrity', () => {
	it('contains 90 paired items numbered sequentially 1..90 with non-empty A and B statements', () => {
		expect(PAPI_QUESTIONS).toHaveLength(90);

		PAPI_QUESTIONS.forEach((item, index) => {
			expect(item.num).toBe(index + 1);
			expect(item.a.trim().length).toBeGreaterThan(0);
			expect(item.b.trim().length).toBeGreaterThan(0);
			expect(item.a.trim()).not.toBe(item.b.trim());
		});
	});
});

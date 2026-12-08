import { describe, expect, it } from 'vitest';
import {
	KRAEPELIN_COLUMNS,
	PAIRS_PER_COL,
	ROWS_PER_COL,
	SECONDS_PER_COL,
	TOTAL_COLS,
	TOTAL_TEST_SECONDS,
	VISIBLE_COLS
} from './kraepelin';

describe('kraepelin item bank & timing constants', () => {
	it('contains 50 columns with 28 single-digit numbers each', () => {
		expect(TOTAL_COLS).toBe(50);
		expect(KRAEPELIN_COLUMNS).toHaveLength(50);
		expect(ROWS_PER_COL).toBe(28);
		expect(PAIRS_PER_COL).toBe(27);
		expect(VISIBLE_COLS).toBe(3);

		for (const col of KRAEPELIN_COLUMNS) {
			expect(col).toHaveLength(28);
			for (const digit of col) {
				expect(Number.isInteger(digit)).toBe(true);
				expect(digit).toBeGreaterThanOrEqual(0);
				expect(digit).toBeLessThanOrEqual(9);
			}
		}
	});

	it('matches 15 seconds per column for 12.5 minutes total', () => {
		expect(SECONDS_PER_COL).toBe(15);
		expect(TOTAL_COLS * SECONDS_PER_COL).toBe(TOTAL_TEST_SECONDS);
		expect(TOTAL_TEST_SECONDS).toBe(750);
	});
});

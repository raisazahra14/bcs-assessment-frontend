import { describe, expect, it } from 'vitest';
import { parseSafeSvg } from '$lib/utils/svgSanitizer';
import { TIU_EXAMPLE_QUESTION, TIU_QUESTIONS, TIU_TOTAL_QUESTIONS } from './tiu';

describe('TIU question bank integrity', () => {
	it('contains 30 timed questions separate from the intro example question', () => {
		expect(TIU_TOTAL_QUESTIONS).toBe(30);
		expect(TIU_QUESTIONS).toHaveLength(TIU_TOTAL_QUESTIONS);
		expect(TIU_EXAMPLE_QUESTION.isExample).toBe(true);
		expect(TIU_QUESTIONS.every((q) => !q.isExample)).toBe(true);
	});

	it('renders valid SVG stimuli and options for all 30 questions and the example', () => {
		for (const q of [TIU_EXAMPLE_QUESTION, ...TIU_QUESTIONS]) {
			expect(q.stimuli).toHaveLength(4);
			expect(q.options).toHaveLength(5);
			for (const stim of q.stimuli) {
				expect(parseSafeSvg(stim)).not.toBeNull();
			}
			const optSvgs = q.options.map((o) => o.svg);
			expect(new Set(optSvgs).size).toBe(5);
			for (const svg of optSvgs) {
				expect(parseSafeSvg(svg)).not.toBeNull();
			}
		}
	});

	it('produces distinct polygon-scale items instead of repeating identical stimuli', () => {
		const polygonItems = TIU_QUESTIONS.filter((q) => q.category === 'Penambahan & Inversi Isi');
		expect(polygonItems.length).toBeGreaterThanOrEqual(8);
		const signatures = polygonItems.map((q) => q.stimuli.join('||'));
		// Every consecutive item differs and at least 6 distinct variants exist
		expect(new Set(signatures).size).toBeGreaterThanOrEqual(6);
		for (let i = 1; i < polygonItems.length; i++) {
			expect(signatures[i]).not.toBe(signatures[i - 1]);
		}
	});
});

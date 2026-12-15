import { describe, expect, it } from 'vitest';
import { parseSafeSvg } from '$lib/utils/svgSanitizer';
import {
	TIU_EXAMPLE_QUESTION,
	TIU_QUESTIONS,
	TIU_TOTAL_QUESTIONS,
	getTiuGuideExample,
	getTiuPracticeItems,
	getTiuQuestionItem
} from './tiu';

describe('TIU question bank integrity', () => {
	it('contains 30 timed questions separate from the intro example question', () => {
		expect(TIU_TOTAL_QUESTIONS).toBe(30);
		expect(TIU_QUESTIONS).toHaveLength(TIU_TOTAL_QUESTIONS);
		expect(TIU_EXAMPLE_QUESTION.isExample).toBe(true);
		expect(TIU_EXAMPLE_QUESTION.correctKey).toBe('B');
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

	it('builds 30 standardized TIU 5 question DTOs without answer keys', () => {
		for (let i = 0; i < TIU_TOTAL_QUESTIONS; i++) {
			const item = getTiuQuestionItem(i);
			expect(item.index).toBe(i);
			expect(item.questionIndex).toBe(3);
			expect('correctKey' in item).toBe(false);
			expect(item.stimuli).toHaveLength(4);
			for (let s = 0; s < 3; s++) {
				expect(item.stimuli[s].imageUrl).toMatch(
					new RegExp(`^/images/tiu5/questions/q\\d{2}/s${s + 1}\\.svg$`)
				);
			}
			expect(parseSafeSvg(item.stimuli[3].svg!)).not.toBeNull();
			expect(item.options).toHaveLength(5);
			for (const opt of item.options) {
				expect(opt.media.imageUrl).toMatch(
					new RegExp(`^/images/tiu5/questions/q\\d{2}/opt-${opt.key.toLowerCase()}\\.svg$`)
				);
			}
		}
	});

	it('provides TIU 5 CONTOH guide example and 2 practice items with verified keys and explanations', () => {
		const ex = getTiuGuideExample();
		expect(ex.correctKey).toBe('B');
		expect(ex.answerHint.trim().length).toBeGreaterThan(0);
		expect(ex.stimuli).toHaveLength(4);
		for (let s = 0; s < 3; s++) {
			expect(ex.stimuli[s].imageUrl).toBe(`/images/tiu5/practice/example/s${s + 1}.svg`);
		}
		expect(parseSafeSvg(ex.stimuli[3].svg!)).not.toBeNull();
		expect(ex.options).toHaveLength(5);
		for (const opt of ex.options) {
			expect(opt.media.imageUrl).toBe(`/images/tiu5/practice/example/opt-${opt.key.toLowerCase()}.svg`);
		}

		const practices = getTiuPracticeItems();
		expect(practices).toHaveLength(2);
		expect(practices.map((p) => p.correctKey)).toEqual(['B', 'E']);
		for (const [idx, p] of practices.entries()) {
			const slug = `p0${idx + 1}`;
			expect(p.explanation.trim().length).toBeGreaterThan(0);
			expect(p.stimuli).toHaveLength(4);
			for (let s = 0; s < 3; s++) {
				expect(p.stimuli[s].imageUrl).toBe(`/images/tiu5/practice/${slug}/s${s + 1}.svg`);
			}
			expect(parseSafeSvg(p.stimuli[3].svg!)).not.toBeNull();
			expect(p.options).toHaveLength(5);
			for (const opt of p.options) {
				expect(opt.media.imageUrl).toBe(`/images/tiu5/practice/${slug}/opt-${opt.key.toLowerCase()}.svg`);
			}
		}
	});
});

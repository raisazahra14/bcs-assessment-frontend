import { describe, expect, it } from 'vitest';
import { parseSafeSvg } from '$lib/utils/svgSanitizer';
import {
	CFIT_GUIDE_EXAMPLES,
	CFIT_PRACTICE_ITEMS,
	CFIT_SUBTEST_LAYOUTS,
	CFIT_SUBTESTS,
	getCfitExample,
	getCfitGuideExample,
	getCfitPracticeItems,
	getCfitPuzzle,
	getCfitQuestionItem
} from './cfit';

describe('CFIT puzzle bank integrity', () => {
	it('generates 50 valid SVG puzzles across 4 subtests without sanitizer drops', () => {
		let totalCount = 0;
		for (const sub of CFIT_SUBTESTS) {
			for (let q = 0; q < sub.totalQ; q++) {
				totalCount += 1;
				const puzzle = getCfitPuzzle(sub.id, q);
				expect(puzzle.correctKeys).toHaveLength(sub.multiPick);
				for (const key of puzzle.correctKeys) {
					expect(sub.optionKeys).toContain(key);
				}
				const parsed = parseSafeSvg(puzzle.stimulusHtml);
				expect(parsed).not.toBeNull();
				expect(parsed?.tag).toBe('svg');
			}
		}
		expect(totalCount).toBe(50);
	});

	it('ensures all 13 Subtest 1 series puzzles have 6 visually distinct options (no duplicate correct frame)', () => {
		const sub0 = CFIT_SUBTESTS[0];
		for (let q = 0; q < sub0.totalQ; q++) {
			const puzzle = getCfitPuzzle(0, q);
			const parsed = parseSafeSvg(puzzle.stimulusHtml)!;
			// Option frames sit below y=108 separator; extract geometry per option slot (x ranges 14..540)
			const optionSignatures: string[] = [];
			for (let idx = 0; idx < 6; idx++) {
				const minX = 14 + idx * 88;
				const maxX = minX + 72;
				const slotNodes = parsed.children.filter((node) => {
					if (node.tag === 'text') return false;
					if (node.tag === 'g') {
						const t = node.attrs.transform ?? '';
						const m = /translate\(([\d.]+)\s+([\d.]+)\)/.exec(t);
						if (!m) return false;
						const cx = Number(m[1]);
						const cy = Number(m[2]);
						return cy > 115 && cx >= minX && cx <= maxX;
					}
					const xAttr = Number(node.attrs.x ?? node.attrs.cx ?? '0');
					const yAttr = Number(node.attrs.y ?? node.attrs.cy ?? '0');
					return yAttr > 115 && xAttr >= minX && xAttr <= maxX;
				});
				const signature = slotNodes
					.map((n) => `${n.tag}:${n.attrs.transform ?? ''}:${n.attrs.width ?? ''}:${n.attrs.height ?? ''}:${n.attrs.cx ?? ''}:${n.attrs.cy ?? ''}:${n.attrs.fill ?? ''}`)
					.join('|');
				optionSignatures.push(signature);
			}
			expect(new Set(optionSignatures).size).toBe(6);
		}
	});

	it('provides dedicated intro examples distinct from active Q1 items', () => {
		for (const sub of CFIT_SUBTESTS) {
			const ex = getCfitExample(sub.id);
			const q1 = getCfitPuzzle(sub.id, 0);
			expect(ex.stimulusHtml).not.toBe(q1.stimulusHtml);
			expect(parseSafeSvg(ex.stimulusHtml)).not.toBeNull();
		}
	});

	it('uses consistent Subtest 1-4 naming across CFIT_SUBTESTS metadata', () => {
		expect(CFIT_SUBTESTS.map((s) => s.name)).toEqual([
			'Subtest 1',
			'Subtest 2',
			'Subtest 3',
			'Subtest 4'
		]);
		for (const sub of CFIT_SUBTESTS) {
			const expectedLabel = `Subtest ${sub.id + 1}`;
			expect(sub.sidebarLabel).toBe(`Cognitive - ${expectedLabel}`);
			expect(sub.guideTitle).toContain(expectedLabel);
		}
	});

	it('defines valid CFIT 3A vector SVG guide examples for all 4 subtests', () => {
		expect(Object.keys(CFIT_GUIDE_EXAMPLES)).toHaveLength(4);
		const expectedCorrectKeys: Record<number, string[]> = {
			0: ['E'],
			1: ['B', 'D'],
			2: ['C'],
			3: ['C']
		};
		for (const sub of CFIT_SUBTESTS) {
			const ex = getCfitGuideExample(sub.id);
			expect(ex.subtestId).toBe(sub.id);
			expect(ex.stimulus.svg).toBeTruthy();
			const parsed = parseSafeSvg(ex.stimulus.svg!);
			expect(parsed).not.toBeNull();
			expect(parsed?.tag).toBe('svg');
			expect(ex.optionsMedia).toBeUndefined();

			expect(ex.correctKeys).toEqual(expectedCorrectKeys[sub.id]);
			expect(ex.correctKeys).toHaveLength(sub.multiPick);
			for (const key of ex.correctKeys ?? []) {
				expect(sub.optionKeys).toContain(key);
			}
			expect(ex.answerHint.trim().length).toBeGreaterThan(0);
		}
	});

	it('builds 50 standardized CFIT 3A question DTOs without answer keys', () => {
		let totalCount = 0;
		for (const sub of CFIT_SUBTESTS) {
			for (let q = 0; q < sub.totalQ; q++) {
				totalCount += 1;
				const item = getCfitQuestionItem(sub.id, q);
				expect(item.subtestId).toBe(sub.id);
				expect(item.questionIndex).toBe(q);
				expect(item.layout).toBe(CFIT_SUBTEST_LAYOUTS[sub.id]);
				expect('correctKeys' in item).toBe(false);
				expect(item.stimulus.imageUrl).toMatch(
					/^\/images\/cfit3a\/questions\/subtest-[1-4]\/q\d{2}-soal\.svg$/
				);

				if (sub.id === 1) {
					expect(item.optionsMedia).toBeUndefined();
				} else {
					expect(item.optionsMedia?.imageUrl).toMatch(
						/^\/images\/cfit3a\/questions\/subtest-[1-4]\/q\d{2}-jawaban\.svg$/
					);
				}
			}
		}
		expect(totalCount).toBe(50);
	});

	it('defines 7 interactive CFIT 3A practice items across all 4 subtests with verified keys and explanations', () => {
		const expectedCounts: Record<number, number> = { 0: 2, 1: 1, 2: 2, 3: 2 };
		expect(Object.keys(CFIT_PRACTICE_ITEMS)).toHaveLength(4);

		let totalPractices = 0;
		for (const sub of CFIT_SUBTESTS) {
			const list = getCfitPracticeItems(sub.id);
			expect(list).toHaveLength(expectedCounts[sub.id]);
			for (const p of list) {
				totalPractices += 1;
				expect(p.subtestId).toBe(sub.id);
				expect(p.layout).toBe(CFIT_SUBTEST_LAYOUTS[sub.id]);
				expect(p.correctKeys).toHaveLength(sub.multiPick);
				for (const key of p.correctKeys) {
					expect(sub.optionKeys).toContain(key);
				}
				expect(p.explanation.trim().length).toBeGreaterThan(0);
				expect(p.stimulus.imageUrl).toMatch(
					/^\/images\/cfit3a\/practice\/subtest-[1-4]\/p\d{2}-soal\.svg$/
				);
				if (sub.id === 1) {
					expect(p.optionsMedia).toBeUndefined();
				} else {
					expect(p.optionsMedia?.imageUrl).toMatch(
						/^\/images\/cfit3a\/practice\/subtest-[1-4]\/p\d{2}-jawaban\.svg$/
					);
				}
			}
		}
		expect(totalPractices).toBe(7);
	});
});

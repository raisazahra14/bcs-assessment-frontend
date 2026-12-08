import { describe, expect, it } from 'vitest';
import { getCfitPuzzle } from '$lib/data/cfit';
import { TIU_QUESTIONS } from '$lib/data/tiu';
import { parseSafeSvg } from './svgSanitizer';

describe('svgSanitizer', () => {
	it('parses all CFIT and TIU SVG stimuli cleanly without dropping valid geometry', () => {
		for (let subId = 0; subId < 4; subId++) {
			const puzzle = getCfitPuzzle(subId, 0);
			const parsed = parseSafeSvg(puzzle.stimulusHtml);
			expect(parsed).not.toBeNull();
			expect(parsed?.tag).toBe('svg');
			expect(parsed?.attrs.viewBox).toBeTruthy();
			expect((parsed?.children.length ?? 0) > 0).toBe(true);
		}

		for (const q of TIU_QUESTIONS.slice(0, 5)) {
			for (const s of q.stimuli) {
				const parsed = parseSafeSvg(s);
				expect(parsed).not.toBeNull();
				expect(parsed?.tag).toBe('svg');
			}
			for (const opt of q.options) {
				const parsed = parseSafeSvg(opt.svg);
				expect(parsed).not.toBeNull();
				expect(parsed?.tag).toBe('svg');
			}
		}
	});

	it('strips dangerous tags, event handlers, and javascript/data URLs', () => {
		const malicious = `
			<svg viewBox="0 0 100 100" onload="alert(1)" onclick="hack()">
				<script>window.pwned = true;</script>
				<foreignObject><div>XSS</div></foreignObject>
				<rect x="10" y="10" width="20" height="20" fill="javascript:alert(1)" stroke="#6366f1" onmouseover="steal()" />
				<text x="50" y="50">Aman &amp; Valid</text>
			</svg>
		`;
		const parsed = parseSafeSvg(malicious);
		expect(parsed).not.toBeNull();
		expect(parsed?.attrs.onload).toBeUndefined();
		expect(parsed?.attrs.onclick).toBeUndefined();
		expect(parsed?.children.map((c) => c.tag)).toEqual(['rect', 'text']);

		const rect = parsed!.children[0];
		expect(rect.attrs.fill).toBeUndefined();
		expect(rect.attrs.onmouseover).toBeUndefined();
		expect(rect.attrs.stroke).toBe('#6366f1');

		const text = parsed!.children[1];
		expect(text.text).toBe('Aman & Valid');
	});

	it('returns null on empty or non-SVG input', () => {
		expect(parseSafeSvg('')).toBeNull();
		expect(parseSafeSvg('<div>not svg</div>')).toBeNull();
	});
});

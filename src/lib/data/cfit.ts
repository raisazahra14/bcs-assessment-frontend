import type { CfitSubtestConfig } from '$lib/types/assessment';

export const CFIT_SUBTESTS: CfitSubtestConfig[] = [
	{
		id: 0,
		name: 'Test 1',
		sidebarLabel: 'Cognitive - Test 1',
		badge: 'Deret Gambar',
		durationSeconds: 180,
		durationLabel: '3 Menit',
		guideTitle: 'Petunjuk Test 1 — Melengkapi Deret',
		guideBody: 'Untuk mengisi kotak yang kosong, perhatikan pola perubahan gambar dari kiri ke kanan, lalu pilih jawaban A–F.',
		totalQ: 13,
		multiPick: 1,
		optionKeys: ['A', 'B', 'C', 'D', 'E', 'F']
	},
	{
		id: 1,
		name: 'Test 2',
		sidebarLabel: 'Cognitive - Test 2',
		badge: 'Pilih 2 Jawaban',
		durationSeconds: 240,
		durationLabel: '4 Menit',
		guideTitle: 'Petunjuk Test 2 — Klasifikasi Gambar',
		guideBody: 'Pilih tepat 2 gambar yang berbeda pola atau karakteristiknya di antara 3 gambar yang lain. Contoh: B & D.',
		totalQ: 14,
		multiPick: 2,
		optionKeys: ['A', 'B', 'C', 'D', 'E']
	},
	{
		id: 2,
		name: 'Test 3',
		sidebarLabel: 'Cognitive - Test 3',
		badge: 'Matriks Pola',
		durationSeconds: 180,
		durationLabel: '3 Menit',
		guideTitle: 'Petunjuk Test 3 — Matriks Pola',
		guideBody: 'Untuk mengisi kotak matriks yang kosong, perhatikan hubungan pola dari kiri ke kanan dan dari atas ke bawah.',
		totalQ: 13,
		multiPick: 1,
		optionKeys: ['A', 'B', 'C', 'D', 'E', 'F']
	},
	{
		id: 3,
		name: 'Test 4',
		sidebarLabel: 'Cognitive - Test 4',
		badge: 'Posisi Titik',
		durationSeconds: 150,
		durationLabel: '2,5 Menit',
		guideTitle: 'Petunjuk Test 4 — Posisi Titik (Topologi)',
		guideBody: 'Perhatikan kondisi letak titik pada gambar acuan di sebelah kiri, lalu pilih opsi A–E dengan kondisi topologi titik yang identik.',
		totalQ: 10,
		multiPick: 1,
		optionKeys: ['A', 'B', 'C', 'D', 'E']
	}
];

export interface CfitPuzzleView {
	stimulusHtml: string;
	correctKeys: string[];
}

function seriesStemSvg(qIndex: number, customLabel?: string): CfitPuzzleView {
	const variant = qIndex % 3;
	const keys = ['A', 'B', 'C', 'D', 'E', 'F'];
	const correctIdx = (qIndex * 2 + 2) % 6;

	const renderFrame = (step: number, xOffset: number, label?: string, highlight = false) => {
		const stroke = highlight ? '#f59e0b' : 'currentColor';
		const bg = highlight ? 'rgba(245, 158, 11, 0.09)' : 'rgba(148, 163, 184, 0.08)';
		const cx = xOffset + 42;
		const cy = 44;

		let figure = '';
		if (step === -1) {
			figure = `<text x="${cx}" y="${cy + 10}" text-anchor="middle" fill="#f59e0b" font-family="monospace" font-weight="800" font-size="28">?</text>`;
		} else if (variant === 0) {
			// Rotating branch/needle progression
			const angle = (qIndex * 15 + step * 25) % 360;
			figure = `<g transform="translate(${cx} ${cy}) rotate(${angle})">
				<path d="M0 20V-20M0 -12L-7 -19M0 -12L7 -19M0 -2L8 -8M0 6L-8 0" stroke="#6366f1" stroke-width="3" stroke-linecap="round"/>
			</g>`;
		} else if (variant === 1) {
			// Step-wise bar growth + accent dot
			const bars = (step % 5) + 1;
			figure = Array.from({ length: bars }, (_, b) => {
				const h = 10 + b * 6;
				const x = cx - 22 + b * 9;
				return `<rect x="${x}" y="${cy + 20 - h}" width="6" height="${h}" rx="2" fill="${b === bars - 1 ? '#f59e0b' : '#6366f1'}"/>`;
			}).join('');
		} else {
			// Orbiting dot around square/diamond
			const pos: [number, number][] = [
				[-16, -16],
				[0, -18],
				[16, -16],
				[18, 0],
				[16, 16],
				[0, 18]
			];
			const [dx, dy] = pos[step % pos.length];
			figure = `<rect x="${cx - 12}" y="${cy - 12}" width="24" height="24" rx="4" fill="none" stroke="currentColor" stroke-width="2.5"/>
				<circle cx="${cx + dx}" cy="${cy + dy}" r="5.5" fill="#f59e0b"/>`;
		}

		const topTag = label
			? `<text x="${cx}" y="110" text-anchor="middle" fill="currentColor" font-family="monospace" font-weight="700" font-size="12">${label}</text>`
			: '';

		return `<rect x="${xOffset}" y="6" width="84" height="76" rx="10" fill="${bg}" stroke="${stroke}" stroke-width="${highlight ? 2.5 : 1.5}" ${highlight ? 'stroke-dasharray="5 3"' : ''}/>${figure}${topTag}`;
	};

	const stemFrames = [0, 1, 2]
		.map((s, i) => renderFrame(s, 20 + i * 100))
		.concat([renderFrame(-1, 320, undefined, true)])
		.join('');

	const wrongSteps = [1, 2, 3, 4, 5].map((d) => (3 + d) % 6);
	let wPtr = 0;

	const optionFrames = keys
		.map((k, idx) => {
			const stepVal = idx === correctIdx ? 3 : wrongSteps[wPtr++];
			const x = 14 + idx * 88;
			const stroke = 'currentColor';
			const cx = x + 36;
			const cy = 158;
			let fig = '';
			if (variant === 0) {
				const angle = (qIndex * 15 + stepVal * 25) % 360;
				fig = `<g transform="translate(${cx} ${cy}) rotate(${angle})">
					<path d="M0 17V-17M0 -10L-6 -16M0 -10L6 -16M0 -2L7 -7M0 5L-7 0" stroke="#6366f1" stroke-width="2.5" stroke-linecap="round"/>
				</g>`;
			} else if (variant === 1) {
				const bars = stepVal + 1;
				const stepWidth = 7;
				const startX = cx - ((bars - 1) * stepWidth) / 2 - 2.25;
				fig = Array.from({ length: bars }, (_, b) => {
					const h = 8 + b * 4.5;
					const bx = startX + b * stepWidth;
					return `<rect x="${bx}" y="${cy + 16 - h}" width="4.5" height="${h}" rx="1.5" fill="${b === bars - 1 ? '#f59e0b' : '#6366f1'}"/>`;
				}).join('');
			} else {
				const pos: [number, number][] = [
					[-14, -14],
					[0, -16],
					[14, -14],
					[16, 0],
					[14, 14],
					[0, 16]
				];
				const [dx, dy] = pos[stepVal % pos.length];
				fig = `<rect x="${cx - 10}" y="${cy - 10}" width="20" height="20" rx="3" fill="none" stroke="${stroke}" stroke-width="2"/>
					<circle cx="${cx + dx}" cy="${cy + dy}" r="4.5" fill="#f59e0b"/>`;
			}

			return `<rect x="${x}" y="122" width="72" height="72" rx="10" fill="rgba(148,163,184,0.08)" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.5"/>
				${fig}
				<text x="${cx}" y="212" text-anchor="middle" fill="currentColor" font-family="monospace" font-weight="700" font-size="13">${k}</text>`;
		})
		.join('');

	const stimulusHtml = `<svg viewBox="0 0 556 226" class="w-full max-w-2xl h-auto text-slate-800 dark:text-slate-100" aria-hidden="true">
		<text x="20" y="98" fill="currentColor" opacity="0.65" font-family="sans-serif" font-weight="700" font-size="11">${customLabel ?? `DERET SOAL ${qIndex + 1}`}</text>
		${stemFrames}
		<line x1="16" y1="108" x2="540" y2="108" stroke="currentColor" stroke-opacity="0.15" stroke-width="1"/>
		${optionFrames}
	</svg>`;

	return { stimulusHtml, correctKeys: [keys[correctIdx]] };
}

function classificationSvg(qIndex: number): CfitPuzzleView {
	const keys = ['A', 'B', 'C', 'D', 'E'];
	// Choose 2 outlier indices deterministically
	const pairs: [number, number][] = [
		[1, 3],
		[0, 4],
		[2, 4],
		[0, 2],
		[1, 4]
	];
	const [out1, out2] = pairs[qIndex % pairs.length];
	const mode = qIndex % 3;

	const cards = keys
		.map((k, idx) => {
			const isOutlier = idx === out1 || idx === out2;
			const x = 14 + idx * 102;
			const cx = x + 44;
			const cy = 58;
			let shape = '';

			if (mode === 0) {
				// 3 angular polygons vs 2 curved ellipses/circles
				if (isOutlier) {
					shape =
						idx === out1
							? `<circle cx="${cx}" cy="${cy}" r="18" fill="none" stroke="#6366f1" stroke-width="3"/>`
							: `<ellipse cx="${cx}" cy="${cy}" rx="22" ry="13" fill="none" stroke="#6366f1" stroke-width="3"/>`;
				} else {
					const variants = [
						`<polygon points="${cx},${cy - 20} ${cx + 20},${cy + 16} ${cx - 20},${cy + 16}" fill="none" stroke="currentColor" stroke-width="3"/>`,
						`<rect x="${cx - 17}" y="${cy - 17}" width="34" height="34" fill="none" stroke="currentColor" stroke-width="3"/>`,
						`<polygon points="${cx},${cy - 20} ${cx + 20},${cy} ${cx},${cy + 20} ${cx - 20},${cy}" fill="none" stroke="currentColor" stroke-width="3"/>`
					];
					shape = variants[idx % variants.length];
				}
			} else if (mode === 1) {
				// 3 cards with 3 dots vs 2 cards with 2 dots
				const count = isOutlier ? 2 : 3;
				const dots = Array.from({ length: count }, (_, d) => {
					const dx = cx - (count === 2 ? 10 : 16) + d * 16;
					return `<circle cx="${dx}" cy="${cy}" r="5.5" fill="${isOutlier ? '#f59e0b' : '#6366f1'}"/>`;
				}).join('');
				shape = `<rect x="${cx - 26}" y="${cy - 20}" width="52" height="40" rx="6" fill="none" stroke="currentColor" stroke-width="2"/>${dots}`;
			} else {
				// 3 upward arrows vs 2 horizontal/downward arrows
				const rot = isOutlier ? (idx === out1 ? 90 : 180) : 0;
				shape = `<g transform="translate(${cx} ${cy}) rotate(${rot})">
					<line x1="0" y1="18" x2="0" y2="-16" stroke="#6366f1" stroke-width="4" stroke-linecap="round"/>
					<polyline points="-10,-6 0,-18 10,-6" fill="none" stroke="#6366f1" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
				</g>`;
			}

			return `<rect x="${x}" y="12" width="88" height="92" rx="12" fill="rgba(148,163,184,0.08)" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.5"/>
				${shape}
				<text x="${cx}" y="124" text-anchor="middle" fill="currentColor" font-family="monospace" font-weight="700" font-size="14">${k}</text>`;
		})
		.join('');

	const stimulusHtml = `<svg viewBox="0 0 524 138" class="w-full max-w-2xl h-auto text-slate-800 dark:text-slate-100" aria-hidden="true">${cards}</svg>`;
	return { stimulusHtml, correctKeys: [keys[out1], keys[out2]].sort() };
}

function matrixSvg(qIndex: number): CfitPuzzleView {
	const keys = ['A', 'B', 'C', 'D', 'E', 'F'];
	const correctIdx = (qIndex + 1) % 6;

	// 2x2 matrix where row changes shape/color & col shifts corner
	const drawCell = (
		x: number,
		y: number,
		size: number,
		quad: number,
		isCircle: boolean,
		filled: boolean,
		isQuestion = false
	) => {
		const bg = isQuestion ? 'rgba(245,158,11,0.1)' : 'rgba(148,163,184,0.08)';
		const stroke = isQuestion ? '#f59e0b' : 'currentColor';
		if (isQuestion) {
			return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="8" fill="${bg}" stroke="${stroke}" stroke-width="2" stroke-dasharray="4 3"/>
				<text x="${x + size / 2}" y="${y + size / 2 + 8}" text-anchor="middle" fill="#f59e0b" font-family="monospace" font-weight="800" font-size="22">?</text>`;
		}
		const offsets: [number, number][] = [
			[size * 0.3, size * 0.3],
			[size * 0.7, size * 0.3],
			[size * 0.3, size * 0.7],
			[size * 0.7, size * 0.7]
		];
		const [ox, oy] = offsets[quad % 4];
		const elem = isCircle
			? `<circle cx="${x + ox}" cy="${y + oy}" r="${size * 0.14}" fill="${filled ? '#6366f1' : 'none'}" stroke="#6366f1" stroke-width="2.5"/>`
			: `<rect x="${x + ox - size * 0.13}" y="${y + oy - size * 0.13}" width="${size * 0.26}" height="${size * 0.26}" rx="3" fill="${filled ? '#f59e0b' : 'none'}" stroke="#f59e0b" stroke-width="2.5"/>`;
		return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="8" fill="${bg}" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.5"/>${elem}`;
	};

	const startQ = qIndex % 4;
	const row0Circle = qIndex % 2 === 0;
	const row1Circle = !row0Circle;

	const matrixHtml = [
		drawCell(26, 16, 62, startQ, row0Circle, true),
		drawCell(96, 16, 62, (startQ + 1) % 4, row0Circle, false),
		drawCell(26, 86, 62, (startQ + 2) % 4, row1Circle, true),
		drawCell(96, 86, 62, (startQ + 3) % 4, row1Circle, false, true)
	].join('');

	const targetQuad = (startQ + 3) % 4;
	const wrongConfigs: Array<[number, boolean, boolean]> = [
		[targetQuad, row1Circle, true],
		[(targetQuad + 1) % 4, row1Circle, false],
		[targetQuad, row0Circle, false],
		[(targetQuad + 2) % 4, row1Circle, false],
		[(targetQuad + 3) % 4, row0Circle, true]
	];
	let wPtr = 0;

	const optionsHtml = keys
		.map((k, idx) => {
			const col = idx % 3;
			const row = Math.floor(idx / 3);
			const ox = 228 + col * 102;
			const oy = 14 + row * 82;
			const [qd, ic, fl] = idx === correctIdx ? [targetQuad, row1Circle, false] : wrongConfigs[wPtr++];
			return `${drawCell(ox, oy, 56, qd, ic, fl)}
				<text x="${ox + 72}" y="${oy + 34}" fill="currentColor" font-family="monospace" font-weight="700" font-size="14">${k}</text>`;
		})
		.join('');

	const stimulusHtml = `<svg viewBox="0 0 540 170" class="w-full max-w-2xl h-auto text-slate-800 dark:text-slate-100" aria-hidden="true">
		${matrixHtml}
		<line x1="194" y1="14" x2="194" y2="156" stroke="currentColor" stroke-opacity="0.18" stroke-width="1.5"/>
		${optionsHtml}
	</svg>`;

	return { stimulusHtml, correctKeys: [keys[correctIdx]] };
}

function topologySvg(qIndex: number): CfitPuzzleView {
	const keys = ['A', 'B', 'C', 'D', 'E'];
	const correctIdx = (qIndex + 2) % 5;
	// Condition depends on qIndex % 3:
	// 0: Inside circle AND inside rect
	// 1: Inside triangle AND outside circle
	// 2: Inside circle ONLY (outside rect)

	const renderCase = (x: number, y: number, w: number, h: number, dotType: 'match' | 'wrong1' | 'wrong2' | 'wrong3' | 'wrong4', label: string) => {
		const cx = x + w / 2;
		const cy = y + h / 2;
		const cond = qIndex % 3;
		let shapes = '';
		let dot: [number, number] = [cx, cy];

		if (cond === 0) {
			shapes = `<rect x="${cx - 24}" y="${cy - 20}" width="34" height="34" rx="4" fill="none" stroke="currentColor" stroke-width="2"/>
				<circle cx="${cx + 8}" cy="${cy + 4}" r="18" fill="none" stroke="#6366f1" stroke-width="2"/>`;
			const map: Record<string, [number, number]> = {
				match: [cx, cy + 2], // inside both
				wrong1: [cx - 16, cy - 12], // rect only
				wrong2: [cx + 20, cy + 6], // circle only
				wrong3: [cx - 28, cy + 22], // outside both
				wrong4: [cx + 24, cy - 18] // outside both
			};
			dot = map[dotType];
		} else if (cond === 1) {
			shapes = `<polygon points="${cx - 4},${cy - 24} ${cx + 24},${cy + 20} ${cx - 28},${cy + 20}" fill="none" stroke="currentColor" stroke-width="2"/>
				<circle cx="${cx + 6}" cy="${cy + 8}" r="15" fill="none" stroke="#6366f1" stroke-width="2"/>`;
			const map: Record<string, [number, number]> = {
				match: [cx - 6, cy - 8], // inside triangle, outside circle
				wrong1: [cx + 4, cy + 8], // inside both
				wrong2: [cx + 16, cy + 8], // circle only
				wrong3: [cx - 28, cy - 14], // outside both
				wrong4: [cx + 18, cy - 18] // outside both
			};
			dot = map[dotType];
		} else {
			shapes = `<circle cx="${cx - 6}" cy="${cy}" r="20" fill="none" stroke="#6366f1" stroke-width="2"/>
				<rect x="${cx - 2}" y="${cy - 14}" width="26" height="28" rx="4" fill="none" stroke="currentColor" stroke-width="2"/>`;
			const map: Record<string, [number, number]> = {
				match: [cx - 16, cy], // circle only
				wrong1: [cx + 6, cy], // inside both
				wrong2: [cx + 18, cy], // rect only
				wrong3: [cx - 28, cy - 22], // outside both
				wrong4: [cx + 28, cy + 20] // outside both
			};
			dot = map[dotType];
		}

		return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="rgba(148,163,184,0.08)" stroke="${label === 'ACUAN' ? '#6366f1' : 'currentColor'}" stroke-opacity="${label === 'ACUAN' ? '0.8' : '0.3'}" stroke-width="${label === 'ACUAN' ? 2 : 1.5}"/>
			${shapes}
			<circle cx="${dot[0]}" cy="${dot[1]}" r="4" fill="#f59e0b"/>
			<text x="${cx}" y="${y + h + 18}" text-anchor="middle" fill="currentColor" font-family="monospace" font-weight="700" font-size="12">${label}</text>`;
	};

	const wrongTypes: Array<'wrong1' | 'wrong2' | 'wrong3' | 'wrong4'> = [
		'wrong1',
		'wrong2',
		'wrong3',
		'wrong4'
	];
	let wPtr = 0;

	const refHtml = renderCase(14, 16, 86, 86, 'match', 'ACUAN');
	const optsHtml = keys
		.map((k, idx) => {
			const dt = idx === correctIdx ? 'match' : wrongTypes[wPtr++];
			return renderCase(124 + idx * 86, 16, 78, 86, dt, k);
		})
		.join('');

	const stimulusHtml = `<svg viewBox="0 0 562 128" class="w-full max-w-2xl h-auto text-slate-800 dark:text-slate-100" aria-hidden="true">
		${refHtml}
		<line x1="112" y1="16" x2="112" y2="108" stroke="currentColor" stroke-opacity="0.2" stroke-width="1.5"/>
		${optsHtml}
	</svg>`;

	return { stimulusHtml, correctKeys: [keys[correctIdx]] };
}

export function getCfitPuzzle(subtestId: number, qIndex: number): CfitPuzzleView {
	if (subtestId === 0) return seriesStemSvg(qIndex);
	if (subtestId === 1) return classificationSvg(qIndex);
	if (subtestId === 2) return matrixSvg(qIndex);
	return topologySvg(qIndex);
}

export function getCfitExample(subtestId: number): CfitPuzzleView {
	if (subtestId === 0) return seriesStemSvg(7, 'CONTOH DERET');
	if (subtestId === 1) return classificationSvg(7);
	if (subtestId === 2) return matrixSvg(7);
	return topologySvg(7);
}

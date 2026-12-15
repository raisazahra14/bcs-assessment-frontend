import type {
	TiuExampleDto,
	TiuItemDto,
	TiuPracticeItemDto,
	TiuQuestion
} from '$lib/types/assessment';

function svgBox(inner: string): string {
	return `<svg viewBox="0 0 100 100" class="w-full h-24 text-slate-800 dark:text-slate-100" aria-hidden="true">${inner}</svg>`;
}

const QUESTION_MARK_SVG = svgBox(
	`<text x="50" y="64" text-anchor="middle" fill="#f59e0b" font-family="monospace" font-weight="800" font-size="44">?</text>`
);

function buildRotationSet(index: number): TiuQuestion {
	const seq = Math.floor(index / 3);
	const baseAngles = [0, 45, 90, 135, 180, 225, 270];
	const base = baseAngles[seq % baseAngles.length];
	const delta = seq % 2 === 0 ? 90 : 45;
	const a2 = (base + delta) % 360;
	const b1 = (base + 45) % 360;
	const b2 = (b1 + delta) % 360;
	const fillA = seq % 3 === 0 ? 'currentColor' : '#6366f1';
	const fillB = seq % 3 === 1 ? '#6366f1' : 'currentColor';

	const arrow = (angle: number, stroke: string, hasDot: boolean) =>
		svgBox(
			`<g transform="translate(50 50) rotate(${angle})">
				<line x1="0" y1="24" x2="0" y2="-20" stroke="${stroke}" stroke-width="5" stroke-linecap="round"/>
				<polyline points="-13,-7 0,-22 13,-7" fill="none" stroke="${stroke}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
				${hasDot ? '<circle cx="0" cy="18" r="5" fill="#f59e0b"/>' : '<rect x="-5" y="13" width="10" height="10" fill="#f59e0b"/>'}
			</g>`
		);

	const keys: Array<'A' | 'B' | 'C' | 'D' | 'E'> = ['A', 'B', 'C', 'D', 'E'];
	const correctIdx = index % 5;
	const distractorAngles = [
		(b2 + 90) % 360,
		(b2 + 180) % 360,
		(b2 + 270) % 360,
		(b2 + 45) % 360
	];
	let dPtr = 0;

	return {
		index,
		category: 'Rotasi & Transformasi',
		prompt: 'Perhatikan perubahan arah dan elemen pada gambar (1) ke (2), lalu terapkan aturan yang sama dari (3) ke (4).',
		stimuli: [
			arrow(base, fillA, true),
			arrow(a2, fillA, false),
			arrow(b1, fillB, true),
			QUESTION_MARK_SVG
		],
		questionIndex: 3,
		correctKey: keys[correctIdx],
		options: keys.map((key, idx) => {
			if (idx === correctIdx) {
				return { key, svg: arrow(b2, fillB, false) };
			}
			const ang = distractorAngles[dPtr++];
			const wrongDot = idx % 2 === 0;
			return { key, svg: arrow(ang, fillB, wrongDot) };
		})
	};
}

function buildPolygonScaleSet(index: number): TiuQuestion {
	const seq = Math.floor(index / 3);
	const countBase = (seq % 3) + 1;
	const countNext = countBase + 1;
	const countSecond = countBase + 2;
	const countAnswer = countSecond + 1;

	const shapePairs: Array<['rect' | 'circle' | 'diamond', 'rect' | 'circle' | 'diamond']> = [
		['rect', 'diamond'],
		['circle', 'rect'],
		['diamond', 'circle']
	];
	const [shapeA, shapeB] = shapePairs[seq % shapePairs.length];
	const distractorShape = (['rect', 'circle', 'diamond'] as const).find(
		(s) => s !== shapeA && s !== shapeB
	)!;
	const startFilled = seq % 2 === 0;
	const endFilled = !startFilled;

	const drawDots = (n: number, shape: 'circle' | 'rect' | 'diamond', filled: boolean) => {
		const positions: [number, number][] = [
			[28, 28],
			[72, 28],
			[50, 50],
			[28, 72],
			[72, 72],
			[50, 22],
			[50, 78]
		];
		const items = positions
			.slice(0, Math.min(n, positions.length))
			.map(([cx, cy]) => {
				if (shape === 'circle') {
					return `<circle cx="${cx}" cy="${cy}" r="7.5" fill="${filled ? '#6366f1' : 'none'}" stroke="#6366f1" stroke-width="3"/>`;
				}
				if (shape === 'rect') {
					return `<rect x="${cx - 7}" y="${cy - 7}" width="14" height="14" rx="2" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="3"/>`;
				}
				return `<polygon points="${cx},${cy - 9} ${cx + 9},${cy} ${cx},${cy + 9} ${cx - 9},${cy}" fill="${filled ? '#f59e0b' : 'none'}" stroke="#f59e0b" stroke-width="2.5"/>`;
			})
			.join('');
		return svgBox(items);
	};

	const keys: Array<'A' | 'B' | 'C' | 'D' | 'E'> = ['A', 'B', 'C', 'D', 'E'];
	const correctIdx = (index + 2) % 5;
	const wrongConfigs: Array<[number, 'circle' | 'rect' | 'diamond', boolean]> = [
		[Math.max(1, countAnswer - 1), shapeB, endFilled],
		[countAnswer, shapeB, startFilled],
		[Math.min(7, countAnswer + 1), shapeB, endFilled],
		[countSecond, distractorShape, endFilled]
	];
	let wPtr = 0;

	return {
		index,
		category: 'Penambahan & Inversi Isi',
		prompt: 'Amati perubahan jumlah elemen dan jenis isian (penuh ke garis luar) pada pasangan gambar berikut.',
		stimuli: [
			drawDots(countBase, shapeA, startFilled),
			drawDots(countNext, shapeA, endFilled),
			drawDots(countSecond, shapeB, startFilled),
			QUESTION_MARK_SVG
		],
		questionIndex: 3,
		correctKey: keys[correctIdx],
		options: keys.map((key, idx) => {
			if (idx === correctIdx) {
				return { key, svg: drawDots(countAnswer, shapeB, endFilled) };
			}
			const [n, sh, fl] = wrongConfigs[wPtr++];
			return { key, svg: drawDots(n, sh, fl) };
		})
	};
}

function buildMirrorShiftSet(index: number): TiuQuestion {
	const drawQuad = (corner: 0 | 1 | 2 | 3, innerCircle: boolean, accentRing: boolean) => {
		const coords: [number, number][] = [
			[28, 28],
			[72, 28],
			[72, 72],
			[28, 72]
		];
		const [cx, cy] = coords[corner];
		const ring = accentRing
			? `<circle cx="50" cy="50" r="34" fill="none" stroke="#6366f1" stroke-width="2.5" stroke-dasharray="5 3"/>`
			: `<rect x="16" y="16" width="68" height="68" rx="10" fill="none" stroke="currentColor" stroke-width="2.5"/>`;
		const marker = innerCircle
			? `<circle cx="${cx}" cy="${cy}" r="10" fill="#f59e0b"/>`
			: `<polygon points="${cx},${cy - 10} ${cx + 10},${cy + 9} ${cx - 10},${cy + 9}" fill="#6366f1"/>`;
		return svgBox(`${ring}${marker}`);
	};

	const c1 = (index % 4) as 0 | 1 | 2 | 3;
	const c2 = ((c1 + 2) % 4) as 0 | 1 | 2 | 3;
	const c3 = ((c1 + 1) % 4) as 0 | 1 | 2 | 3;
	const c4 = ((c3 + 2) % 4) as 0 | 1 | 2 | 3;

	const keys: Array<'A' | 'B' | 'C' | 'D' | 'E'> = ['A', 'B', 'C', 'D', 'E'];
	const correctIdx = (index + 1) % 5;
	const wrongs: Array<[0 | 1 | 2 | 3, boolean, boolean]> = [
		[c3, true, true],
		[c2, false, true],
		[c4, true, false],
		[c1, false, true]
	];
	let wPtr = 0;

	return {
		index,
		category: 'Pencerminan Diagonal',
		prompt: 'Perhatikan perpindahan posisi simbol secara diagonal dan perubahan bentuk bingkai luar.',
		stimuli: [
			drawQuad(c1, true, false),
			drawQuad(c2, false, false),
			drawQuad(c3, true, true),
			QUESTION_MARK_SVG
		],
		questionIndex: 3,
		correctKey: keys[correctIdx],
		options: keys.map((key, idx) => {
			if (idx === correctIdx) {
				return { key, svg: drawQuad(c4, false, true) };
			}
			const [corner, ic, ar] = wrongs[wPtr++];
			return { key, svg: drawQuad(corner, ic, ar) };
		})
	};
}

const TIU5_EXAMPLE_SET: TiuQuestion = {
	index: 0,
	isExample: true,
	category: 'Analogi Ukuran & Bentuk',
	prompt: 'Perhatikan perubahan dari gambar (1) ke (2), lalu terapkan pola yang sama dari gambar (3) ke (4).',
	questionIndex: 3,
	correctKey: 'B',
	stimuli: [
		svgBox('<circle cx="50" cy="50" r="30" fill="none" stroke="#6366f1" stroke-width="4"/>'),
		svgBox('<circle cx="50" cy="50" r="18" fill="none" stroke="#6366f1" stroke-width="4"/>'),
		svgBox('<rect x="22" y="22" width="56" height="56" rx="2" fill="none" stroke="#6366f1" stroke-width="4"/>'),
		QUESTION_MARK_SVG
	],
	options: [
		{
			key: 'A',
			svg: svgBox('<rect x="33" y="33" width="34" height="34" rx="2" fill="#6366f1" stroke="#6366f1" stroke-width="3"/>')
		},
		{
			key: 'B',
			svg: svgBox('<rect x="33" y="33" width="34" height="34" rx="2" fill="none" stroke="#6366f1" stroke-width="4"/>')
		},
		{
			key: 'C',
			svg: svgBox('<rect x="22" y="22" width="56" height="56" rx="2" fill="none" stroke="#6366f1" stroke-width="4"/>')
		},
		{
			key: 'D',
			svg: svgBox('<circle cx="50" cy="50" r="18" fill="none" stroke="#6366f1" stroke-width="4"/>')
		},
		{
			key: 'E',
			svg: svgBox('<circle cx="50" cy="50" r="30" fill="none" stroke="#6366f1" stroke-width="4"/>')
		}
	]
};

export const TIU_EXAMPLE_ANSWER_HINT =
	'Jawaban contoh: B (lingkaran besar mengecil menjadi lingkaran kecil, maka persegi besar mengecil menjadi persegi kecil)';

const FIGURATIVE_SET: TiuQuestion = {
	index: 1,
	category: 'Analogi Figuratif',
	prompt: 'Perhatikan transformasi seluruh elemen (ranting, tanda tambah, persegi-belah ketupat, dan kurva) dari gambar (1) ke (2), lalu temukan gambar (3) yang sesuai menuju (4).',
	questionIndex: 2,
	correctKey: 'C',
	stimuli: [
		svgBox(
			'<path d="M26 56V26M26 34L16 26M26 42L14 34M26 50L16 44M26 34L36 26M26 42L38 34M26 50L36 44" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>' +
				'<path d="M72 16V36M62 26H82" stroke="#6366f1" stroke-width="5" stroke-linecap="round"/>' +
				'<rect x="14" y="64" width="22" height="22" fill="currentColor"/><polygon points="25,64 36,75 25,86 14,75" fill="#f59e0b"/>' +
				'<path d="M56 56C66 46 84 52 84 66C84 80 68 88 54 82C44 78 46 64 56 56Z" fill="currentColor"/>'
		),
		svgBox(
			'<path d="M26 56V22M26 30L16 24M26 38L14 32M26 46L16 40M26 30L36 24M26 38L38 32M26 46L36 40" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>' +
				'<rect x="62" y="14" width="24" height="24" fill="#6366f1"/><path d="M74 17V35M65 26H83" stroke="white" stroke-width="3.5" stroke-linecap="round"/>' +
				'<path d="M54 56C64 46 84 52 84 68C84 82 66 88 52 82C42 78 44 64 54 56Z" fill="none" stroke="currentColor" stroke-width="3.5"/>'
		),
		QUESTION_MARK_SVG,
		svgBox(
			'<path d="M26 24V54M26 44L16 52M26 38L14 44M26 44L36 52M26 38L38 44" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>' +
				'<rect x="62" y="14" width="24" height="24" fill="none" stroke="#6366f1" stroke-width="3"/><polygon points="74,17 83,26 74,35 65,26" fill="#6366f1"/>' +
				'<path d="M54 58C64 48 84 54 84 68C84 82 66 88 52 82C42 78 44 66 54 58Z" fill="none" stroke="currentColor" stroke-width="3"/>'
		)
	],
	options: [
		{
			key: 'A',
			svg: svgBox(
				'<path d="M26 56V26M26 30L16 24M26 34L36 24" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>' +
					'<polygon points="74,14 78,24 88,28 78,32 74,42 70,32 60,28 70,24" fill="#6366f1"/>' +
					'<rect x="14" y="64" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3"/><polygon points="25,67 33,75 25,83 17,75" fill="currentColor"/>' +
					'<path d="M54 56C64 46 84 52 84 68C84 82 66 88 52 82C42 78 44 64 54 56Z" fill="currentColor"/>'
			)
		},
		{
			key: 'B',
			svg: svgBox(
				'<path d="M26 56V24M26 28L14 22M26 28L38 22M26 34L18 30M26 34L34 30" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>' +
					'<polygon points="74,14 78,24 88,28 78,32 74,42 70,32 60,28 70,24" fill="#6366f1"/>' +
					'<rect x="14" y="64" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3"/>' +
					'<path d="M54 56C64 46 84 52 84 68C84 82 66 88 52 82C42 78 44 64 54 56Z" fill="currentColor"/>'
			)
		},
		{
			key: 'C',
			svg: svgBox(
				'<path d="M26 56V24M26 28L14 22M26 28L38 22" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>' +
					'<polygon points="74,14 78,24 88,28 78,32 74,42 70,32 60,28 70,24" fill="#6366f1"/>' +
					'<rect x="14" y="64" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3"/>' +
					'<path d="M54 56C64 46 84 52 84 68C84 82 66 88 52 82C42 78 44 64 54 56Z" fill="none" stroke="currentColor" stroke-width="3"/>'
			)
		},
		{
			key: 'D',
			svg: svgBox(
				'<path d="M26 24V54M26 44L16 52M26 44L36 52" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>' +
					'<polygon points="74,14 78,24 88,28 78,32 74,42 70,32 60,28 70,24" fill="#6366f1"/>' +
					'<rect x="14" y="64" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3"/>' +
					'<path d="M54 56C64 46 84 52 84 68C84 82 66 88 52 82C42 78 44 64 54 56Z" fill="currentColor"/>'
			)
		},
		{
			key: 'E',
			svg: svgBox(
				'<polygon points="26,14 30,24 40,28 30,32 26,42 22,32 12,28 22,24" fill="#6366f1"/>' +
					'<path d="M74 56V24M74 28L62 22M74 28L86 22" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>' +
					'<path d="M18 56C28 46 48 52 48 68C48 82 30 88 16 82C6 78 8 64 18 56Z" fill="currentColor"/>' +
					'<rect x="64" y="64" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3"/>'
			)
		}
	]
};

export const TIU_EXAMPLE_QUESTION: TiuQuestion = TIU5_EXAMPLE_SET;
export const TIU_TOTAL_QUESTIONS = 30;
export const TIU_DURATION_SECONDS = 7 * 60; // 7 Menit

const TIU_OPTION_KEYS: ReadonlyArray<'A' | 'B' | 'C' | 'D' | 'E'> = ['A', 'B', 'C', 'D', 'E'];

export function getTiuGuideExample(): TiuExampleDto {
	const basePath = '/images/tiu5/practice/example';
	return {
		index: 0,
		isExample: true,
		category: 'Contoh Soal',
		prompt:
			'Perhatikan perubahan dari gambar (1) ke (2), lalu terapkan pola yang sama dari gambar (3) ke (4).',
		stimuli: [
			{ imageUrl: `${basePath}/s1.svg`, alt: 'Contoh gambar 1' },
			{ imageUrl: `${basePath}/s2.svg`, alt: 'Contoh gambar 2' },
			{ imageUrl: `${basePath}/s3.svg`, alt: 'Contoh gambar 3' },
			{ svg: QUESTION_MARK_SVG, alt: 'Contoh bagian yang dicari' }
		],
		questionIndex: 3,
		options: TIU_OPTION_KEYS.map((key) => ({
			key,
			media: {
				imageUrl: `${basePath}/opt-${key.toLowerCase()}.svg`,
				alt: `Contoh pilihan ${key}`
			}
		})),
		correctKey: 'B',
		answerHint:
			'Jawaban contoh: B (lingkaran besar mengecil menjadi lingkaran kecil dengan garis tipis yang sama, maka persegi besar mengecil menjadi persegi kecil)'
	};
}

export const TIU_PRACTICE_ITEMS: TiuPracticeItemDto[] = [
	{
		id: 'tiu-p1',
		index: 0,
		practiceIndex: 0,
		title: 'Latihan 1',
		category: 'Latihan 1',
		prompt:
			'Perhatikan perubahan dari gambar (1) ke (2), lalu terapkan pola yang sama dari gambar (3) ke (4).',
		stimuli: [
			{ imageUrl: '/images/tiu5/practice/p01/s1.svg', alt: 'Latihan 1 gambar 1' },
			{ imageUrl: '/images/tiu5/practice/p01/s2.svg', alt: 'Latihan 1 gambar 2' },
			{ imageUrl: '/images/tiu5/practice/p01/s3.svg', alt: 'Latihan 1 gambar 3' },
			{ svg: QUESTION_MARK_SVG, alt: 'Latihan 1 bagian yang dicari' }
		],
		questionIndex: 3,
		options: TIU_OPTION_KEYS.map((key) => ({
			key,
			media: {
				imageUrl: `/images/tiu5/practice/p01/opt-${key.toLowerCase()}.svg`,
				alt: `Latihan 1 pilihan ${key}`
			}
		})),
		correctKey: 'B',
		explanation:
			'Dari gambar (1) ke (2), persegi mendapatkan garis tegak pendek di bagian atas tengahnya. Jika pola yang sama diterapkan pada garis mendatar (3), hasilnya adalah garis mendatar dengan garis tegak pendek di bagian atas tengahnya (B).'
	},
	{
		id: 'tiu-p2',
		index: 1,
		practiceIndex: 1,
		title: 'Latihan 2',
		category: 'Latihan 2',
		prompt:
			'Perhatikan perubahan dari gambar (1) ke (2), lalu terapkan pola yang sama dari gambar (3) ke (4).',
		stimuli: [
			{ imageUrl: '/images/tiu5/practice/p02/s1.svg', alt: 'Latihan 2 gambar 1' },
			{ imageUrl: '/images/tiu5/practice/p02/s2.svg', alt: 'Latihan 2 gambar 2' },
			{ imageUrl: '/images/tiu5/practice/p02/s3.svg', alt: 'Latihan 2 gambar 3' },
			{ svg: QUESTION_MARK_SVG, alt: 'Latihan 2 bagian yang dicari' }
		],
		questionIndex: 3,
		options: TIU_OPTION_KEYS.map((key) => ({
			key,
			media: {
				imageUrl: `/images/tiu5/practice/p02/opt-${key.toLowerCase()}.svg`,
				alt: `Latihan 2 pilihan ${key}`
			}
		})),
		correctKey: 'E',
		explanation:
			'Dari gambar (1) ke (2), lingkaran dibelah secara vertikal menjadi setengah lingkaran dengan tinggi yang tetap sama. Maka persegi pada gambar (3) dibelah vertikal menjadi persegi panjang tegak dengan tinggi yang sama (E).'
	}
];

export function getTiuPracticeItems(): TiuPracticeItemDto[] {
	return TIU_PRACTICE_ITEMS.map((item) => ({
		...item,
		stimuli: item.stimuli.map((s) => ({ ...s })),
		options: item.options.map((opt) => ({
			key: opt.key,
			media: { ...opt.media }
		}))
	}));
}

export function getTiuQuestionItem(index: number): TiuItemDto {
	const qNum = index + 1;
	const qPad = String(qNum).padStart(2, '0');
	const basePath = `/images/tiu5/questions/q${qPad}`;

	return {
		index,
		category: 'Analogi Pola Gambar',
		prompt:
			'Perhatikan perubahan dari gambar (1) ke (2), lalu pilih gambar (A–E) yang tepat untuk melengkapi bagian (4) dari (3).',
		stimuli: [
			{ imageUrl: `${basePath}/s1.svg`, alt: `Soal ${qNum} gambar 1` },
			{ imageUrl: `${basePath}/s2.svg`, alt: `Soal ${qNum} gambar 2` },
			{ imageUrl: `${basePath}/s3.svg`, alt: `Soal ${qNum} gambar 3` },
			{ svg: QUESTION_MARK_SVG, alt: `Soal ${qNum} bagian yang dicari` }
		],
		questionIndex: 3,
		options: TIU_OPTION_KEYS.map((key) => ({
			key,
			media: {
				imageUrl: `${basePath}/opt-${key.toLowerCase()}.svg`,
				alt: `Soal ${qNum} pilihan ${key}`
			}
		}))
	};
}

export const TIU_QUESTIONS: TiuQuestion[] = Array.from({ length: TIU_TOTAL_QUESTIONS }, (_, i) => {
	if (i === 0) return buildRotationSet(0);
	if (i === 1) return FIGURATIVE_SET;
	if (i % 3 === 2) return buildRotationSet(i);
	if (i % 3 === 0) return buildPolygonScaleSet(i);
	return buildMirrorShiftSet(i);
});

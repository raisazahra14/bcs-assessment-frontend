import type {
	CfitExampleDto,
	CfitItemDto,
	CfitPracticeItemDto,
	CfitStimulusLayout,
	CfitSubtestConfig
} from '$lib/types/assessment';

export const CFIT_SUBTESTS: CfitSubtestConfig[] = [
	{
		id: 0,
		name: 'Subtest 1',
		sidebarLabel: 'Cognitive - Subtest 1',
		badge: 'Deret Gambar',
		durationSeconds: 180,
		durationLabel: '3 Menit',
		guideTitle: 'Petunjuk Subtest 1 — Melengkapi Deret',
		guideBody: 'Untuk mengisi kotak yang kosong, perhatikan pola perubahan gambar dari kiri ke kanan, lalu pilih 1 jawaban yang paling tepat dari opsi A–F.',
		totalQ: 13,
		multiPick: 1,
		optionKeys: ['A', 'B', 'C', 'D', 'E', 'F']
	},
	{
		id: 1,
		name: 'Subtest 2',
		sidebarLabel: 'Cognitive - Subtest 2',
		badge: 'Klasifikasi Gambar',
		durationSeconds: 240,
		durationLabel: '4 Menit',
		guideTitle: 'Petunjuk Subtest 2 — Klasifikasi Gambar',
		guideBody: 'Pilih tepat 2 gambar yang berbeda pola atau karakteristiknya di antara 3 gambar yang lain. Contoh: B & D.',
		totalQ: 14,
		multiPick: 2,
		optionKeys: ['A', 'B', 'C', 'D', 'E']
	},
	{
		id: 2,
		name: 'Subtest 3',
		sidebarLabel: 'Cognitive - Subtest 3',
		badge: 'Matriks Pola',
		durationSeconds: 180,
		durationLabel: '3 Menit',
		guideTitle: 'Petunjuk Subtest 3 — Matriks Pola',
		guideBody: 'Untuk mengisi kotak matriks yang kosong, perhatikan hubungan pola dari kiri ke kanan dan dari atas ke bawah, lalu pilih 1 jawaban dari opsi A–F.',
		totalQ: 13,
		multiPick: 1,
		optionKeys: ['A', 'B', 'C', 'D', 'E', 'F']
	},
	{
		id: 3,
		name: 'Subtest 4',
		sidebarLabel: 'Cognitive - Subtest 4',
		badge: 'Posisi Titik',
		durationSeconds: 150,
		durationLabel: '2,5 Menit',
		guideTitle: 'Petunjuk Subtest 4 — Posisi Titik (Topologi)',
		guideBody: 'Perhatikan kondisi letak titik pada gambar acuan, lalu pilih opsi A–E yang memungkinkan penempatan titik dengan kondisi posisi yang identik terhadap bangun-bangunnya.',
		totalQ: 10,
		multiPick: 1,
		optionKeys: ['A', 'B', 'C', 'D', 'E']
	}
];

function renderGuidePetals(cx: number, cy: number, angles: number[], scale = 1): string {
	return angles
		.map(
			(deg) => `<g transform="translate(${cx} ${cy}) scale(${scale}) rotate(${deg})">
				<path d="M0 -24 C4.4 -18 4.4 -10.5 0 -10.5 C-4.4 -10.5 -4.4 -18 0 -24 Z" fill="rgba(99,102,241,0.14)" stroke="#6366f1" stroke-width="2.1" stroke-linejoin="round"/>
			</g>`
		)
		.join('');
}

function cfit3aGuideSeriesSvg(): string {
	const keys = ['A', 'B', 'C', 'D', 'E', 'F'];
	const stemAngles: (number[] | null)[] = [[0], [0, 45], [0, 45, 90], null];

	const stemFrames = stemAngles
		.map((angles, i) => {
			const x = 20 + i * 100;
			const cx = x + 42;
			const cy = 44;
			const isQuestion = angles === null;
			const stroke = isQuestion ? '#f59e0b' : 'currentColor';
			const bg = isQuestion ? 'rgba(245, 158, 11, 0.09)' : 'rgba(148, 163, 184, 0.08)';
			const inner = isQuestion
				? `<text x="${cx}" y="${cy + 10}" text-anchor="middle" fill="#f59e0b" font-family="monospace" font-weight="800" font-size="28">?</text>`
				: renderGuidePetals(cx, cy, angles, 1);
			return `<rect x="${x}" y="6" width="84" height="76" rx="10" fill="${bg}" stroke="${stroke}" stroke-opacity="${isQuestion ? '1' : '0.35'}" stroke-width="${isQuestion ? 2.5 : 1.5}" ${isQuestion ? 'stroke-dasharray="5 3"' : ''}/>${inner}`;
		})
		.join('');

	const optionAngles: number[][] = [
		[0, 315, 270, 225], // A
		[0, 45, 90, 135, 180, 225, 270, 315], // B
		[270, 315, 0, 45], // C
		[315, 0, 45, 90], // D
		[0, 45, 90, 135], // E (correct)
		[45, 90] // F
	];

	const optionFrames = keys
		.map((k, idx) => {
			const x = 14 + idx * 88;
			const cx = x + 36;
			const cy = 158;
			const fig = renderGuidePetals(cx, cy, optionAngles[idx], 0.84);
			return `<rect x="${x}" y="122" width="72" height="72" rx="10" fill="rgba(148,163,184,0.08)" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.5"/>
				${fig}
				<text x="${cx}" y="212" text-anchor="middle" fill="currentColor" font-family="monospace" font-weight="700" font-size="13">${k}</text>`;
		})
		.join('');

	return `<svg viewBox="0 0 556 226" class="w-full max-w-2xl h-auto text-slate-800 dark:text-slate-100" aria-hidden="true">
		<text x="20" y="98" fill="currentColor" opacity="0.65" font-family="sans-serif" font-weight="700" font-size="11">CONTOH DERET</text>
		${stemFrames}
		<line x1="16" y1="108" x2="540" y2="108" stroke="currentColor" stroke-opacity="0.15" stroke-width="1"/>
		${optionFrames}
	</svg>`;
}

function cfit3aGuideClassificationSvg(): string {
	const keys = ['A', 'B', 'C', 'D', 'E'];

	const cards = keys
		.map((k, idx) => {
			const x = 14 + idx * 102;
			const cx = x + 44;
			const cy = 58;
			let shape = '';

			if (idx === 0) {
				// A: Triangle pointing up
				shape = `<polygon points="${cx},${cy - 21} ${cx + 22},${cy + 17} ${cx - 22},${cy + 17}" fill="rgba(99,102,241,0.09)" stroke="#6366f1" stroke-width="2.8" stroke-linejoin="round"/>`;
			} else if (idx === 1) {
				// B: Diamond / rotated square (outlier)
				shape = `<polygon points="${cx},${cy - 22} ${cx + 22},${cy} ${cx},${cy + 22} ${cx - 22},${cy}" fill="rgba(99,102,241,0.09)" stroke="#6366f1" stroke-width="2.8" stroke-linejoin="round"/>`;
			} else if (idx === 2) {
				// C: Triangle pointing left
				shape = `<polygon points="${cx - 19},${cy} ${cx + 15},${cy - 22} ${cx + 15},${cy + 22}" fill="rgba(99,102,241,0.09)" stroke="#6366f1" stroke-width="2.8" stroke-linejoin="round"/>`;
			} else if (idx === 3) {
				// D: Square (outlier)
				shape = `<rect x="${cx - 18}" y="${cy - 18}" width="36" height="36" rx="2" fill="rgba(99,102,241,0.09)" stroke="#6366f1" stroke-width="2.8" stroke-linejoin="round"/>`;
			} else {
				// E: Triangle pointing down
				shape = `<polygon points="${cx - 22},${cy - 17} ${cx + 22},${cy - 17} ${cx},${cy + 21}" fill="rgba(99,102,241,0.09)" stroke="#6366f1" stroke-width="2.8" stroke-linejoin="round"/>`;
			}

			return `<rect x="${x}" y="12" width="88" height="92" rx="12" fill="rgba(148,163,184,0.08)" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.5"/>
				${shape}
				<text x="${cx}" y="124" text-anchor="middle" fill="currentColor" font-family="monospace" font-weight="700" font-size="14">${k}</text>`;
		})
		.join('');

	return `<svg viewBox="0 0 524 138" class="w-full max-w-2xl h-auto text-slate-800 dark:text-slate-100" aria-hidden="true">${cards}</svg>`;
}

function renderGuideBird(
	cx: number,
	cy: number,
	opts: { scale?: number; flipX?: boolean; flipY?: boolean; speckled?: boolean } = {}
): string {
	const s = opts.scale ?? 1;
	const sx = opts.flipX ? -s : s;
	const sy = opts.flipY ? -s : s;
	const stroke = '#6366f1';
	const fill = 'rgba(99,102,241,0.10)';
	const speckles = opts.speckled
		? `<path d="M-9 -5 Q-4 -2 -2 1" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>
			<circle cx="-1" cy="3" r="1.2" fill="${stroke}"/>
			<circle cx="4" cy="2" r="1.2" fill="${stroke}"/>
			<circle cx="8" cy="1" r="1.2" fill="${stroke}"/>
			<circle cx="1.5" cy="6.5" r="1.2" fill="${stroke}"/>
			<circle cx="6.5" cy="5.5" r="1.2" fill="${stroke}"/>`
		: '';

	return `<g transform="translate(${cx} ${cy}) scale(${sx} ${sy})">
		<path d="M-12 -10 L-18 -8 L-12 -5 C-11 4 -4 9 4 9 C11 9 16 3 18 -6 C13 -1 7 0 2 -3 C-2 -6 -3 -11 -7 -13 C-10 -14 -12 -12 -12 -10 Z" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
		<circle cx="-9" cy="-9.5" r="1.2" fill="${stroke}"/>
		<path d="M-2 9 L-4 17 M-5.5 17 L-2.5 17 M4 9 L5 17 M3.5 17 L6.5 17" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>
		${speckles}
	</g>`;
}

function cfit3aGuideMatrixSvg(): string {
	const keys = ['A', 'B', 'C', 'D', 'E', 'F'];

	const drawFrame = (x: number, y: number, size: number, inner: string, isQuestion = false) => {
		const bg = isQuestion ? 'rgba(245,158,11,0.1)' : 'rgba(148,163,184,0.08)';
		const stroke = isQuestion ? '#f59e0b' : 'currentColor';
		return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="8" fill="${bg}" stroke="${stroke}" stroke-opacity="${isQuestion ? '1' : '0.3'}" stroke-width="${isQuestion ? 2 : 1.5}" ${isQuestion ? 'stroke-dasharray="4 3"' : ''}/>${inner}`;
	};

	const matrixCells = [
		drawFrame(26, 16, 62, renderGuideBird(57, 45, { scale: 1.05, flipX: false, speckled: false })),
		drawFrame(96, 16, 62, renderGuideBird(127, 45, { scale: 1.05, flipX: true, speckled: false })),
		drawFrame(26, 86, 62, renderGuideBird(57, 115, { scale: 1.05, flipX: false, speckled: true })),
		drawFrame(
			96,
			86,
			62,
			'<text x="127" y="125" text-anchor="middle" fill="#f59e0b" font-family="monospace" font-weight="800" font-size="22">?</text>',
			true
		)
	].join('');

	const optionFigs = (ox: number, oy: number, idx: number): string => {
		const cx = ox + 28;
		const cy = oy + 26;
		if (idx === 0) return renderGuideBird(cx, cy, { scale: 0.95, flipX: false, speckled: true });
		if (idx === 1) return renderGuideBird(cx, cy, { scale: 0.95, flipX: true, speckled: false });
		if (idx === 2) return renderGuideBird(cx, cy, { scale: 0.95, flipX: true, speckled: true });
		if (idx === 3) return renderGuideBird(cx, oy + 30, { scale: 0.95, flipX: true, flipY: true, speckled: true });
		if (idx === 4) {
			return (
				renderGuideBird(ox + 19, oy + 19, { scale: 0.56, flipX: false, speckled: false }) +
				renderGuideBird(ox + 38, oy + 37, { scale: 0.56, flipX: false, speckled: false })
			);
		}
		return renderGuideBird(cx, cy, { scale: 0.95, flipX: false, speckled: false });
	};

	const optionsHtml = keys
		.map((k, idx) => {
			const col = idx % 3;
			const row = Math.floor(idx / 3);
			const ox = 228 + col * 102;
			const oy = 14 + row * 82;
			return `${drawFrame(ox, oy, 56, optionFigs(ox, oy, idx))}
				<text x="${ox + 72}" y="${oy + 34}" fill="currentColor" font-family="monospace" font-weight="700" font-size="14">${k}</text>`;
		})
		.join('');

	return `<svg viewBox="0 0 540 170" class="w-full max-w-2xl h-auto text-slate-800 dark:text-slate-100" aria-hidden="true">
		${matrixCells}
		<line x1="194" y1="14" x2="194" y2="156" stroke="currentColor" stroke-opacity="0.18" stroke-width="1.5"/>
		${optionsHtml}
	</svg>`;
}

function cfit3aGuideTopologySvg(): string {
	const keys = ['A', 'B', 'C', 'D', 'E'];

	const renderFrame = (x: number, y: number, w: number, h: number, inner: string, label: string) => {
		const isRef = label === 'ACUAN';
		const cx = x + w / 2;
		return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="rgba(148,163,184,0.08)" stroke="${isRef ? '#6366f1' : 'currentColor'}" stroke-opacity="${isRef ? '0.8' : '0.3'}" stroke-width="${isRef ? 2 : 1.5}"/>
			${inner}
			<text x="${cx}" y="${y + h + 18}" text-anchor="middle" fill="currentColor" font-family="monospace" font-weight="700" font-size="12">${label}</text>`;
	};

	// ACUAN: Square + Circle overlapping with dot inside both
	const refInner = `<rect x="30" y="34" width="32" height="32" rx="2" fill="none" stroke="#6366f1" stroke-width="2.1"/>
		<circle cx="63" cy="65" r="21" fill="none" stroke="#6366f1" stroke-width="2.1"/>
		<circle cx="52" cy="56" r="4.2" fill="#f59e0b"/>`;
	const refHtml = renderFrame(14, 16, 86, 86, refInner, 'ACUAN');

	const optionShapes = (ox: number, oy: number, idx: number): string => {
		const cx = ox + 39;
		const cy = oy + 43;
		if (idx === 0) {
			// A: Square (bottom-left) and Circle (bottom-right), separate
			return `<rect x="${ox + 10}" y="${oy + 38}" width="28" height="28" rx="2" fill="none" stroke="#6366f1" stroke-width="2"/>
				<circle cx="${ox + 56}" cy="${oy + 56}" r="12" fill="none" stroke="#6366f1" stroke-width="2"/>`;
		}
		if (idx === 1) {
			// B: Small circle touching outer top-left corner of vertical rectangle (no overlap)
			return `<circle cx="${ox + 22}" cy="${oy + 27}" r="11" fill="none" stroke="#6366f1" stroke-width="2"/>
				<rect x="${ox + 33}" y="${oy + 31}" width="26" height="36" rx="2" fill="none" stroke="#6366f1" stroke-width="2"/>`;
		}
		if (idx === 2) {
			// C (correct): Circle on top overlapping top edge of square below
			return `<rect x="${cx - 17}" y="${oy + 36}" width="34" height="34" rx="2" fill="none" stroke="#6366f1" stroke-width="2"/>
				<circle cx="${cx}" cy="${oy + 32}" r="13" fill="none" stroke="#6366f1" stroke-width="2"/>`;
		}
		if (idx === 3) {
			// D: Large circle (left) and small diamond (right), separate
			return `<circle cx="${ox + 29}" cy="${cy + 3}" r="19" fill="none" stroke="#6366f1" stroke-width="2"/>
				<polygon points="${ox + 60},${cy - 4} ${ox + 69},${cy + 5} ${ox + 60},${cy + 14} ${ox + 51},${cy + 5}" fill="none" stroke="#6366f1" stroke-width="2" stroke-linejoin="round"/>`;
		}
		// E: Small circle touching outer top vertex of diamond below (no overlap)
		return `<circle cx="${cx}" cy="${oy + 26}" r="11" fill="none" stroke="#6366f1" stroke-width="2"/>
			<polygon points="${cx},${oy + 37} ${cx + 21},${oy + 57} ${cx},${oy + 77} ${cx - 21},${oy + 57}" fill="none" stroke="#6366f1" stroke-width="2" stroke-linejoin="round"/>`;
	};

	const optsHtml = keys
		.map((k, idx) => {
			const ox = 124 + idx * 86;
			return renderFrame(ox, 16, 78, 86, optionShapes(ox, 16, idx), k);
		})
		.join('');

	return `<svg viewBox="0 0 562 128" class="w-full max-w-2xl h-auto text-slate-800 dark:text-slate-100" aria-hidden="true">
		${refHtml}
		<line x1="112" y1="16" x2="112" y2="108" stroke="currentColor" stroke-opacity="0.2" stroke-width="1.5"/>
		${optsHtml}
	</svg>`;
}

export const CFIT_GUIDE_EXAMPLES: Record<number, CfitExampleDto> = {
	0: {
		subtestId: 0,
		stimulus: {
			svg: cfit3aGuideSeriesSvg(),
			alt: 'Contoh soal deret gambar Subtest 1 CFIT 3A'
		},
		correctKeys: ['E'],
		answerHint: 'Jawaban contoh: E (kelopak bertambah 1 searah jarum jam menjadi 4 kelopak)'
	},
	1: {
		subtestId: 1,
		stimulus: {
			svg: cfit3aGuideClassificationSvg(),
			alt: 'Contoh klasifikasi lima gambar A sampai E Subtest 2 CFIT 3A'
		},
		correctKeys: ['B', 'D'],
		answerHint: 'Jawaban contoh: B & D (dua gambar berbentuk segiempat, berbeda dari tiga gambar segitiga)'
	},
	2: {
		subtestId: 2,
		stimulus: {
			svg: cfit3aGuideMatrixSvg(),
			alt: 'Contoh soal matriks 2x2 Subtest 3 CFIT 3A'
		},
		correctKeys: ['C'],
		answerHint: 'Jawaban contoh: C (burung bercorak bintik menghadap ke kanan, mengikuti pola baris dan kolom)'
	},
	3: {
		subtestId: 3,
		stimulus: {
			svg: cfit3aGuideTopologySvg(),
			alt: 'Contoh soal posisi titik Subtest 4 CFIT 3A'
		},
		correctKeys: ['C'],
		answerHint: 'Jawaban contoh: C (memiliki area irisan persegi dan lingkaran untuk menempatkan titik di dalam keduanya)'
	}
};

export function getCfitGuideExample(subtestId: number): CfitExampleDto {
	return CFIT_GUIDE_EXAMPLES[subtestId] ?? CFIT_GUIDE_EXAMPLES[0];
}

export const CFIT_PRACTICE_ITEMS: Record<number, CfitPracticeItemDto[]> = {
	0: [
		{
			id: '0-p1',
			subtestId: 0,
			practiceIndex: 0,
			title: 'Latihan 1',
			layout: 'series',
			promptLabel: 'DERET LATIHAN 1',
			stimulus: {
				imageUrl: '/images/cfit3a/practice/subtest-1/p01-soal.svg',
				alt: 'Soal latihan 1 Subtest 1 CFIT 3A'
			},
			optionsMedia: {
				imageUrl: '/images/cfit3a/practice/subtest-1/p01-jawaban.svg',
				alt: 'Pilihan jawaban A sampai F latihan 1 Subtest 1 CFIT 3A'
			},
			correctKeys: ['C'],
			explanation:
				'Batang ranting berputar searah jarum jam bertahap ke kanan bawah. Urutan lanjutan yang tepat adalah C (arah ranting kanan atas, ranting cabang di sisi kiri-bawah batang sesuai pola rotasi).'
		},
		{
			id: '0-p2',
			subtestId: 0,
			practiceIndex: 1,
			title: 'Latihan 2',
			layout: 'series',
			promptLabel: 'DERET LATIHAN 2',
			stimulus: {
				imageUrl: '/images/cfit3a/practice/subtest-1/p02-soal.svg',
				alt: 'Soal latihan 2 Subtest 1 CFIT 3A'
			},
			optionsMedia: {
				imageUrl: '/images/cfit3a/practice/subtest-1/p02-jawaban.svg',
				alt: 'Pilihan jawaban A sampai F latihan 2 Subtest 1 CFIT 3A'
			},
			correctKeys: ['E'],
			explanation:
				'Bagian gelap di sisi atas kotak terus bertambah turun secara bertahap dari kotak ke-1 hingga ke-3 (sekitar seperempat → sepertiga → setengah kotak), sehingga kelanjutan yang tepat adalah E (sekitar dua pertiga bagian atas gelap).'
		}
	],
	1: [
		{
			id: '1-p1',
			subtestId: 1,
			practiceIndex: 0,
			title: 'Latihan 1',
			layout: 'classification',
			promptLabel: 'LATIHAN 1 — PILIH 2 GAMBAR BERBEDA',
			stimulus: {
				imageUrl: '/images/cfit3a/practice/subtest-2/p01-soal.svg',
				alt: 'Soal latihan 1 Subtest 2 CFIT 3A (opsi A sampai E)'
			},
			correctKeys: ['C', 'E'],
			explanation:
				'Tiga gambar (A, B, D) merupakan lingkaran polos tanpa isi, sedangkan dua gambar (C dan E) merupakan lingkaran yang memiliki corak bintik di dalamnya.'
		}
	],
	2: [
		{
			id: '2-p1',
			subtestId: 2,
			practiceIndex: 0,
			title: 'Latihan 1',
			layout: 'matrix',
			promptLabel: 'MATRIKS LATIHAN 1',
			stimulus: {
				imageUrl: '/images/cfit3a/practice/subtest-3/p01-soal.svg',
				alt: 'Soal latihan 1 Subtest 3 CFIT 3A'
			},
			optionsMedia: {
				imageUrl: '/images/cfit3a/practice/subtest-3/p01-jawaban.svg',
				alt: 'Pilihan jawaban A sampai F latihan 1 Subtest 3 CFIT 3A'
			},
			correctKeys: ['B'],
			explanation:
				'Ketiga sel matriks yang terisi menampilkan pita diagonal gelap dari sudut kiri bawah ke kanan atas dengan ketebalan yang sama, sehingga kotak kosong diisi oleh B.'
		},
		{
			id: '2-p2',
			subtestId: 2,
			practiceIndex: 1,
			title: 'Latihan 2',
			layout: 'matrix',
			promptLabel: 'MATRIKS LATIHAN 2',
			stimulus: {
				imageUrl: '/images/cfit3a/practice/subtest-3/p02-soal.svg',
				alt: 'Soal latihan 2 Subtest 3 CFIT 3A'
			},
			optionsMedia: {
				imageUrl: '/images/cfit3a/practice/subtest-3/p02-jawaban.svg',
				alt: 'Pilihan jawaban A sampai F latihan 2 Subtest 3 CFIT 3A'
			},
			correctKeys: ['F'],
			explanation:
				'Pada baris pertama, dua lingkaran polos di kolom kiri berubah menjadi satu lingkaran polos di kolom kanan. Mengikuti pola yang sama pada baris kedua, dua lingkaran polos di kiri bawah berubah menjadi satu lingkaran polos berukuran sama di kanan bawah (F).'
		}
	],
	3: [
		{
			id: '3-p1',
			subtestId: 3,
			practiceIndex: 0,
			title: 'Latihan 1',
			layout: 'topology',
			promptLabel: 'ACUAN',
			stimulus: {
				imageUrl: '/images/cfit3a/practice/subtest-4/p01-soal.svg',
				alt: 'Acuan latihan 1 Subtest 4 CFIT 3A'
			},
			optionsMedia: {
				imageUrl: '/images/cfit3a/practice/subtest-4/p01-jawaban.svg',
				alt: 'Pilihan jawaban A sampai E latihan 1 Subtest 4 CFIT 3A'
			},
			correctKeys: ['D'],
			explanation:
				'Pada gambar acuan, titik berada di dalam segitiga dan di luar persegi panjang. Hanya pada pilihan D terdapat bagian dalam segitiga yang berada di luar persegi panjang untuk menempatkan titik dengan kondisi identik.'
		},
		{
			id: '3-p2',
			subtestId: 3,
			practiceIndex: 1,
			title: 'Latihan 2',
			layout: 'topology',
			promptLabel: 'ACUAN',
			stimulus: {
				imageUrl: '/images/cfit3a/practice/subtest-4/p02-soal.svg',
				alt: 'Acuan latihan 2 Subtest 4 CFIT 3A'
			},
			optionsMedia: {
				imageUrl: '/images/cfit3a/practice/subtest-4/p02-jawaban.svg',
				alt: 'Pilihan jawaban A sampai E latihan 2 Subtest 4 CFIT 3A'
			},
			correctKeys: ['B'],
			explanation:
				'Pada gambar acuan, titik berada di dalam segitiga sekaligus di bagian atas (cekungan dalam) garis lengkung. Hanya pada pilihan B garis lengkung memotong bagian dalam segitiga sehingga terbentuk ruang yang identik.'
		}
	]
};

export function getCfitPracticeItems(subtestId: number): CfitPracticeItemDto[] {
	const list = CFIT_PRACTICE_ITEMS[subtestId] ?? [];
	return list.map((item) => ({
		...item,
		stimulus: { ...item.stimulus },
		optionsMedia: item.optionsMedia ? { ...item.optionsMedia } : undefined,
		correctKeys: [...item.correctKeys]
	}));
}

export const CFIT_SUBTEST_LAYOUTS: Record<number, CfitStimulusLayout> = {
	0: 'series',
	1: 'classification',
	2: 'matrix',
	3: 'topology'
};

export function getCfitQuestionItem(subtestId: number, qIndex: number): CfitItemDto {
	const layout = CFIT_SUBTEST_LAYOUTS[subtestId] ?? 'series';
	const subNum = subtestId + 1;
	const qNum = qIndex + 1;
	const qPad = String(qNum).padStart(2, '0');
	const basePath = `/images/cfit3a/questions/subtest-${subNum}/q${qPad}`;

	if (subtestId === 1) {
		return {
			subtestId,
			questionIndex: qIndex,
			layout,
			promptLabel: `SOAL ${qNum}`,
			stimulus: {
				imageUrl: `${basePath}-soal.svg`,
				alt: `Soal Subtest ${subNum} nomor ${qNum} (opsi A sampai E)`
			}
		};
	}

	const promptLabel =
		subtestId === 0 ? `DERET SOAL ${qNum}` : subtestId === 2 ? `MATRIKS SOAL ${qNum}` : 'ACUAN';
	const optionRange = subtestId === 3 ? 'A sampai E' : 'A sampai F';

	return {
		subtestId,
		questionIndex: qIndex,
		layout,
		promptLabel,
		stimulus: {
			imageUrl: `${basePath}-soal.svg`,
			alt: `Soal Subtest ${subNum} nomor ${qNum}`
		},
		optionsMedia: {
			imageUrl: `${basePath}-jawaban.svg`,
			alt: `Pilihan jawaban ${optionRange} Subtest ${subNum} nomor ${qNum}`
		}
	};
}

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
	const ex = getCfitGuideExample(subtestId);
	return {
		stimulusHtml: ex.stimulus.svg ?? '',
		correctKeys: [...(ex.correctKeys ?? [])]
	};
}

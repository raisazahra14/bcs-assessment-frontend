import type { TestId, TestModuleMeta } from '$lib/types/assessment';

export const ALL_TEST_CATALOG: Record<TestId, TestModuleMeta> = {
	kraepelin: {
		id: 'kraepelin',
		code: 'T001',
		status: 'Active',
		name: 'Performance',
		shortName: 'Performance Test',
		duration: 'Memiliki Batas Waktu Pengerjaan',
		itemsLabel: '50 Kolom',
		totalItems: 50,
		desc: 'Mengukur kecepatan, ketelitian, dan ketahanan kerja di bawah tekanan waktu.',
		route: '/tes/kraepelin',
		icon: 'view_column',
		categoryTag: 'Kecepatan & Ketelitian'
	},
	papi: {
		id: 'papi',
		code: 'T002',
		status: 'Active',
		name: 'Personality',
		shortName: 'Personality Test',
		duration: 'Tanpa Batas Waktu',
		itemsLabel: '90 Pernyataan',
		totalItems: 90,
		desc: 'Memetakan gaya kerja, kepemimpinan, inisiatif, dan preferensi peran dalam tim.',
		route: '/tes/papi',
		icon: 'psychology',
		categoryTag: 'Kepribadian Kerja'
	},
	cfit: {
		id: 'cfit',
		code: 'T003',
		version: '3A',
		status: 'Active',
		name: 'Cognitive',
		shortName: 'Cognitive Test',
		duration: 'Memiliki Batas Waktu Pengerjaan',
		itemsLabel: '4 Subtes (50 Soal)',
		totalItems: 50,
		desc: 'Mengukur kemampuan analitis dan penalaran pola visual non-verbal.',
		route: '/tes/cfit',
		icon: 'grid_view',
		categoryTag: 'Penalaran Visual'
	},
	tiu: {
		id: 'tiu',
		code: 'T004',
		version: '5',
		status: 'Active',
		name: 'Cognitive',
		shortName: 'Cognitive Test',
		duration: 'Memiliki Batas Waktu Pengerjaan',
		itemsLabel: '30 Soal',
		totalItems: 30,
		desc: 'Mengukur pemahaman pola, analogi gambar, dan penalaran logika.',
		route: '/tes/tiu',
		icon: 'neurology',
		categoryTag: 'Analogi & Logika'
	},
	tbc: {
		id: 'tbc',
		code: 'T005',
		status: 'Optional',
		name: 'TBC*',
		shortName: 'Tes Bidang Kompetensi',
		duration: 'Memiliki Batas Waktu Pengerjaan',
		itemsLabel: '10 Soal',
		totalItems: 10,
		desc: 'Tes kompetensi khusus sesuai kebutuhan operasional logistik, WMS, dan K3/HSE BCS.',
		route: '/tes/tbc',
		icon: 'local_shipping',
		categoryTag: 'Kompetensi Operasional'
	}
};

export const VALID_TEST_IDS: ReadonlySet<TestId> = new Set([
	'kraepelin',
	'papi',
	'cfit',
	'tiu',
	'tbc'
]);

/**
 * Resolves a list of assigned test IDs into catalog metadata, ignoring unknown entries.
 */
export function resolveTestModules(ids: readonly TestId[]): TestModuleMeta[] {
	const modules: TestModuleMeta[] = [];
	for (const id of ids) {
		const meta = ALL_TEST_CATALOG[id];
		if (meta) {
			modules.push(meta);
		}
	}
	return modules;
}

import type { JobVacancy } from '$lib/types/assessment';

export const CAREER_DIVISIONS = [
	{ id: 'All', label: 'Semua Divisi' },
	{ id: 'Operations', label: 'Operations & Port' },
	{ id: 'Fleet', label: 'Fleet & Transport' },
	{ id: 'Warehouse', label: 'Warehouse' },
	{ id: 'Corporate', label: 'Corporate & HSE' }
] as const;

export const CAREER_METRICS = [
	{ value: '25+', label: 'Tahun di Industri Logistik', accent: 'text-indigo-600 dark:text-indigo-400' },
	{ value: '14', label: 'Hub Operasional Nasional', accent: 'text-slate-900 dark:text-white' },
	{ value: '1.800+', label: 'Kru & Spesialis Aktif', accent: 'text-emerald-600 dark:text-emerald-400' }
];

export const CAREER_PILLARS = [
	{
		icon: 'verified_user',
		title: 'Budaya Zero-Incident',
		desc: 'Standar keselamatan kerja K3 & ISO 45001 tersertifikasi di seluruh terminal pelabuhan dan armada.'
	},
	{
		icon: 'trending_up',
		title: 'Pengembangan Karir Terstruktur',
		desc: 'Jalur kompetensi yang jelas dari spesialis operasional hingga kepemimpinan hub regional bersama BCS Academy.'
	}
];

export const JOB_VACANCIES: JobVacancy[] = [
	{
		id: 'job-1',
		reqCode: 'REQ-2026-041',
		title: 'Supply Chain Supervisor',
		division: 'Operations',
		divisionLabel: 'Operations',
		employmentType: 'Full-Time',
		location: 'Cilegon, Banten',
		summary: 'Memimpin dispatch kontainer harian, koordinasi kepabeanan pelabuhan, serta pemantauan SLA klien.',
		searchKeywords: 'supply chain supervisor cilegon banten operations port container'
	},
	{
		id: 'job-2',
		reqCode: 'REQ-2026-038',
		title: 'Fleet Maintenance Coordinator',
		division: 'Fleet',
		divisionLabel: 'Fleet & Transport',
		employmentType: 'Full-Time',
		location: 'Tanjung Priok, Jakarta',
		summary: 'Mengelola jadwal perawatan preventif dan kesiapan operasional armada trailer heavy-duty.',
		searchKeywords: 'fleet maintenance coordinator tanjung priok jakarta transport trailer'
	},
	{
		id: 'job-3',
		reqCode: 'REQ-2026-044',
		title: 'WMS Operations Specialist',
		division: 'Warehouse',
		divisionLabel: 'Warehouse',
		employmentType: 'Full-Time',
		location: 'Cikarang, Jawa Barat',
		summary: 'Mengoptimalkan akurasi inventaris gudang, alur barcode scanning, dan kecepatan cross-docking.',
		searchKeywords: 'wms warehouse management system specialist cikarang bekasi jawa barat'
	},
	{
		id: 'job-4',
		reqCode: 'REQ-2026-039',
		title: 'HSE & Fleet Safety Officer',
		division: 'Corporate',
		divisionLabel: 'Corporate & HSE',
		employmentType: 'Full-Time',
		location: 'Surabaya, Jawa Timur',
		summary: 'Melaksanakan audit keselamatan jalan, briefing pengemudi, dan kepatuhan standar ISO 45001.',
		searchKeywords: 'hse safety officer surabaya jawa timur corporate iso 45001'
	},
	{
		id: 'job-5',
		reqCode: 'REQ-2026-047',
		title: 'Export-Import & Customs Lead',
		division: 'Operations',
		divisionLabel: 'Operations',
		employmentType: 'Full-Time',
		location: 'Balikpapan, Kalimantan Timur',
		summary: 'Mengawasi dokumen PIB/PEB serta kelancaran clearance kawasan berikat untuk kargo proyek.',
		searchKeywords: 'customs export import lead balikpapan kalimantan timur operations pib peb'
	},
	{
		id: 'job-6',
		reqCode: 'REQ-2026-052',
		title: 'Logistics Management Trainee',
		division: 'Corporate',
		divisionLabel: 'Corporate & HSE',
		employmentType: 'Graduate Program',
		location: 'Jakarta Selatan (Rotasional)',
		summary: 'Program rotasi 12 bulan lintas freight forwarding, hub pelabuhan, dan analitik rantai pasok.',
		searchKeywords: 'logistics management trainee jakarta selatan corporate graduate program'
	}
];

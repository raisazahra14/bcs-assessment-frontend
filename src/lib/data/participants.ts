import { ALL_TEST_CATALOG } from '$lib/config/testCatalog';
import type {
	AssessmentPurposeOption,
	ParticipantConfig,
	ParticipantType
} from '$lib/types/assessment';

export { ALL_TEST_CATALOG };

export const EMPLOYEE_ASSESSMENT_PURPOSES: AssessmentPurposeOption[] = [
	{ code: 'EMP-01', label: 'Employee Mapping', category: 'employee' },
	{ code: 'EMP-02', label: 'Promotion', category: 'employee' },
	{ code: 'EMP-03', label: 'Mutation/Transfer', category: 'employee' },
	{ code: 'EMP-04', label: 'Career Development', category: 'employee' },
	{ code: 'EMP-05', label: 'Talent Mapping', category: 'employee' },
	{ code: 'EMP-06', label: 'Development Plan', category: 'employee' },
	{ code: 'EMP-07', label: 'Reassessment', category: 'employee' }
];

export const RECRUITMENT_ASSESSMENT_PURPOSES: AssessmentPurposeOption[] = [
	{ code: 'REC-01', label: 'Recruitment', category: 'recruitment' },
	{ code: 'REC-02', label: 'Magang', category: 'recruitment' },
	{ code: 'REC-03', label: 'PKL', category: 'recruitment' }
];

export const ASSESSMENT_PURPOSES: AssessmentPurposeOption[] = [
	...EMPLOYEE_ASSESSMENT_PURPOSES,
	...RECRUITMENT_ASSESSMENT_PURPOSES
];

export const PARTICIPANT_CONFIGS: Record<ParticipantType, ParticipantConfig> = {
	karyawan: {
		type: 'karyawan',
		label: 'Karyawan (Internal)',
		shortLabel: 'Karyawan',
		code: 'BCS-EMP-2026-112',
		roleDescription: 'Asesmen Pemetaan Kompetensi Internal Karyawan PT Buana Centra Swakarsa',
		fields: [
			{ label: 'Nama Lengkap', value: 'Raka Pratama', type: 'text' },
			{ label: 'NIK', value: 'BCS-04192', type: 'text' },
			{ label: 'Title / Jabatan', value: 'Operations Coordinator', type: 'text' },
			{ label: 'Departemen', value: 'Supply Chain & Port', type: 'text' },
			{ label: 'Lokasi Kerja', value: 'Cilegon, Banten', type: 'text' },
			{
				label: 'Jenis Kelamin',
				value: 'Laki-laki',
				type: 'select',
				options: ['Laki-laki', 'Perempuan']
			},
			{ label: 'Tanggal Lahir', value: '14/05/1995', type: 'text' },
			{ label: 'Email Aktif', value: 'raka.pratama@bcs-logistics.co.id', type: 'email' },
			{ label: 'No. WhatsApp', value: '0812-8890-4412', type: 'tel' }
		],
		tests: [
			ALL_TEST_CATALOG.kraepelin,
			ALL_TEST_CATALOG.papi,
			ALL_TEST_CATALOG.cfit
		]
	},
	'kandidat-karyawan': {
		type: 'kandidat-karyawan',
		label: 'Kandidat — Karyawan',
		shortLabel: 'Kandidat — Karyawan',
		code: 'BCS-KND-2026-084',
		roleDescription: 'Seleksi Kandidat Rekrutmen Karyawan PT Buana Centra Swakarsa',
		fields: [
			{ label: 'Nama Lengkap', value: 'Dimas Wijaya', type: 'text' },
			{ label: 'Tempat, Tanggal Lahir', value: 'Serang, 14/05/1998', type: 'text' },
			{
				label: 'Jenis Kelamin',
				value: 'Laki-laki',
				type: 'select',
				options: ['Laki-laki', 'Perempuan']
			},
			{ label: 'Email Aktif', value: 'dimas.wijaya@email.com', type: 'email' },
			{ label: 'No. WhatsApp', value: '0812-3456-7890', type: 'tel' },
			{ label: 'Posisi yang Dilamar', value: 'Supply Chain Supervisor', type: 'text' },
			{ label: 'Pendidikan Terakhir', value: 'S1 Teknik Industri', type: 'text' },
			{ label: 'Kode Kandidat', value: 'BCS-KND-2026-084', type: 'text' }
		],
		tests: [
			ALL_TEST_CATALOG.kraepelin,
			ALL_TEST_CATALOG.papi,
			ALL_TEST_CATALOG.tiu,
			ALL_TEST_CATALOG.tbc
		]
	},
	'kandidat-magang': {
		type: 'kandidat-magang',
		label: 'Kandidat — Magang',
		shortLabel: 'Kandidat — Magang',
		code: 'BCS-MGG-2026-019',
		roleDescription: 'Seleksi Program Magang Operasional & Supply Chain PT Buana Centra Swakarsa',
		fields: [
			{ label: 'Nama Lengkap', value: 'Nadia Putri', type: 'text' },
			{
				label: 'Jenis Kelamin',
				value: 'Perempuan',
				type: 'select',
				options: ['Laki-laki', 'Perempuan']
			},
			{ label: 'Tempat, Tanggal Lahir', value: 'Bekasi, 22/08/2003', type: 'text' },
			{ label: 'Email Aktif', value: 'nadia.putri@kampus.ac.id', type: 'email' },
			{ label: 'No. WhatsApp', value: '0813-7721-9034', type: 'tel' },
			{ label: 'Jenjang Pendidikan', value: 'S1 (Semester 7)', type: 'text' },
			{ label: 'Program Studi (Prodi)', value: 'Manajemen Logistik', type: 'text' },
			{ label: 'Posisi Magang', value: 'Warehouse Operations Intern', type: 'text' },
			{ label: 'Periode Magang', value: 'Januari – Juni 2027', type: 'text' },
			{ label: 'Kode Kandidat', value: 'BCS-MGG-2026-019', type: 'text' }
		],
		tests: [
			ALL_TEST_CATALOG.kraepelin,
			ALL_TEST_CATALOG.papi,
			ALL_TEST_CATALOG.cfit
		]
	}
};

export interface DemoAccount {
	type: ParticipantType;
	label: string;
	username: string;
	password: string;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
	{
		type: 'karyawan',
		label: 'Karyawan',
		username: 'raka.pratama@bcs-logistics.co.id',
		password: 'bcs-assessment-2026'
	},
	{
		type: 'kandidat-karyawan',
		label: 'Kandidat Karyawan',
		username: 'dimas.wijaya@email.com',
		password: 'bcs-assessment-2026'
	},
	{
		type: 'kandidat-magang',
		label: 'Kandidat Magang',
		username: 'nadia.putri@kampus.ac.id',
		password: 'bcs-assessment-2026'
	}
];

export function resolveParticipantTypeByAccount(identifier: string): ParticipantType {
	const normalized = identifier.trim().toLowerCase();
	if (!normalized) return 'kandidat-magang';
	if (
		/^emp0[1-7]/i.test(normalized) ||
		normalized.includes('emp-') ||
		normalized.includes('@bcs-logistics.co.id') ||
		normalized.includes('bcs-emp') ||
		normalized.includes('bcs-04192') ||
		normalized.includes('karyawan-internal')
	) {
		return 'karyawan';
	}
	if (
		/^rec0[23]/i.test(normalized) ||
		normalized.includes('rec-02') ||
		normalized.includes('rec-03') ||
		normalized.includes('@kampus') ||
		normalized.includes('bcs-mgg') ||
		normalized.includes('magang') ||
		normalized.includes('pkl') ||
		normalized.includes('intern')
	) {
		return 'kandidat-magang';
	}
	if (
		/^rec01/i.test(normalized) ||
		normalized.includes('rec-01') ||
		normalized === 'dimas.wijaya@email.com' ||
		normalized === 'raka.pratama@email.com' ||
		normalized.includes('bcs-knd') ||
		normalized.includes('kandidat')
	) {
		return 'kandidat-karyawan';
	}
	return 'kandidat-magang';
}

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
		label: 'Employee (Karyawan Internal)',
		shortLabel: 'Employee',
		code: 'EMP02261201',
		purposeCode: 'EMP-02',
		roleDescription: 'Asesmen Internal Karyawan PT Buana Centra Swakarsa',
		fields: [
			{ label: 'Participant ID', value: 'EMP02261201', type: 'text', readonly: true },
			{ label: 'Candidate/Employee ID', value: 'BCS-04192', type: 'text' },
			{ label: 'NIK', value: '3672011405950001', type: 'text' },
			{ label: 'Nama', value: 'Raka Pratama', type: 'text' },
			{ label: 'Tanggal Lahir', value: '14/05/1995', type: 'text' },
			{
				label: 'Jenis Kelamin',
				value: 'Laki-laki',
				type: 'select',
				options: ['Laki-laki', 'Perempuan']
			},
			{ label: 'Pendidikan Terakhir', value: 'S1 Teknik Industri', type: 'text' },
			{ label: 'Email', value: 'raka.pratama@bcs-logistics.co.id', type: 'email' },
			{ label: 'No. HP/WhatsApp', value: '0812-8890-4412', type: 'tel' },
			{ label: 'Jabatan Saat Ini', value: 'Operations Coordinator', type: 'text' },
			{ label: 'Departemen', value: 'Supply Chain & Port', type: 'text' },
			{ label: 'Site', value: 'Cilegon, Banten', type: 'text' },
			{ label: 'Status', value: 'Active Employee', type: 'text', readonly: true },
			{ label: 'Tanggal Join', value: '01/03/2021', type: 'text' },
			{
				label: 'Assessment Purpose',
				value: 'Promotion',
				type: 'select',
				options: EMPLOYEE_ASSESSMENT_PURPOSES.map((p) => p.label)
			}
		],
		tests: [
			ALL_TEST_CATALOG.kraepelin,
			ALL_TEST_CATALOG.papi,
			ALL_TEST_CATALOG.cfit
		]
	},
	'kandidat-karyawan': {
		type: 'kandidat-karyawan',
		label: 'Recruitment — Karyawan',
		shortLabel: 'Recruitment — Karyawan',
		code: 'REC01001',
		purposeCode: 'REC-01',
		roleDescription: 'Seleksi Kandidat Rekrutmen Karyawan PT Buana Centra Swakarsa',
		fields: [
			{ label: 'Participant ID', value: 'REC01001', type: 'text', readonly: true },
			{ label: 'Nama', value: 'Dimas Wijaya', type: 'text' },
			{ label: 'Tanggal Lahir', value: '14/05/1998', type: 'text' },
			{ label: 'Usia', value: '28 Tahun', type: 'text' },
			{
				label: 'Jenis Kelamin',
				value: 'Laki-laki',
				type: 'select',
				options: ['Laki-laki', 'Perempuan']
			},
			{ label: 'Pendidikan Terakhir', value: 'S1 Teknik Industri', type: 'text' },
			{ label: 'Email', value: 'dimas.wijaya@email.com', type: 'email' },
			{ label: 'No. HP/WhatsApp', value: '0812-3456-7890', type: 'tel' },
			{ label: 'Posisi yang Dilamar', value: 'Supply Chain Supervisor', type: 'text' },
			{ label: 'Status', value: 'Candidate', type: 'text', readonly: true },
			{ label: 'Tanggal Join', value: '13/12/2026', type: 'text' },
			{ label: 'Assessment Purpose', value: 'Recruitment', type: 'text', readonly: true }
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
		label: 'Recruitment — Magang / PKL',
		shortLabel: 'Recruitment — Magang / PKL',
		code: 'REC02001',
		purposeCode: 'REC-02',
		roleDescription: 'Seleksi Program Magang & PKL PT Buana Centra Swakarsa',
		fields: [
			{ label: 'Participant ID', value: 'REC02001', type: 'text', readonly: true },
			{ label: 'Nama', value: 'Nadia Putri', type: 'text' },
			{ label: 'Tanggal Lahir', value: '22/08/2003', type: 'text' },
			{ label: 'Usia', value: '23 Tahun', type: 'text' },
			{
				label: 'Jenis Kelamin',
				value: 'Perempuan',
				type: 'select',
				options: ['Laki-laki', 'Perempuan']
			},
			{ label: 'Pendidikan Terakhir', value: 'S1 Manajemen Logistik (Semester 7)', type: 'text' },
			{ label: 'Email', value: 'nadia.putri@kampus.ac.id', type: 'email' },
			{ label: 'No. HP/WhatsApp', value: '0813-7721-9034', type: 'tel' },
			{ label: 'Posisi yang Dilamar', value: 'Warehouse Operations Intern', type: 'text' },
			{ label: 'Status', value: 'Candidate', type: 'text', readonly: true },
			{ label: 'Tanggal Join', value: '13/12/2026', type: 'text' },
			{
				label: 'Assessment Purpose',
				value: 'Magang',
				type: 'select',
				options: ['Magang', 'PKL']
			}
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
		label: 'Employee',
		username: 'raka.pratama@bcs-logistics.co.id',
		password: 'bcs-assessment-2026'
	},
	{
		type: 'kandidat-karyawan',
		label: 'Recruitment Karyawan',
		username: 'dimas.wijaya@email.com',
		password: 'bcs-assessment-2026'
	},
	{
		type: 'kandidat-magang',
		label: 'Magang / PKL',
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
		normalized.includes('kandidat')
	) {
		return 'kandidat-karyawan';
	}
	return 'kandidat-magang';
}

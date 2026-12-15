import { describe, expect, it } from 'vitest';
import {
	ALL_TEST_CATALOG,
	ASSESSMENT_PURPOSES,
	EMPLOYEE_ASSESSMENT_PURPOSES,
	PARTICIPANT_CONFIGS,
	RECRUITMENT_ASSESSMENT_PURPOSES,
	resolveParticipantTypeByAccount
} from './participants';

describe('participants config & account resolution', () => {
	it('resolves Magang/PKL codes and emails to kandidat-magang before generic kandidat check', () => {
		expect(resolveParticipantTypeByAccount('kandidat.magang@email.com')).toBe('kandidat-magang');
		expect(resolveParticipantTypeByAccount('nadia.putri@kampus.ac.id')).toBe('kandidat-magang');
		expect(resolveParticipantTypeByAccount('REC02001')).toBe('kandidat-magang');
		expect(resolveParticipantTypeByAccount('REC03001')).toBe('kandidat-magang');
		expect(resolveParticipantTypeByAccount('REC-02')).toBe('kandidat-magang');
		expect(resolveParticipantTypeByAccount('REC-03')).toBe('kandidat-magang');
		expect(resolveParticipantTypeByAccount('pkl.logistik@email.com')).toBe('kandidat-magang');
		expect(resolveParticipantTypeByAccount('intern.supplychain@email.com')).toBe('kandidat-magang');
	});

	it('resolves internal employee and recruitment karyawan accounts accurately', () => {
		expect(resolveParticipantTypeByAccount('raka.pratama@bcs-logistics.co.id')).toBe('karyawan');
		expect(resolveParticipantTypeByAccount('EMP01261201')).toBe('karyawan');
		expect(resolveParticipantTypeByAccount('EMP02261201')).toBe('karyawan');
		expect(resolveParticipantTypeByAccount('EMP07261201')).toBe('karyawan');
		expect(resolveParticipantTypeByAccount('EMP-03')).toBe('karyawan');
		expect(resolveParticipantTypeByAccount('dimas.wijaya@email.com')).toBe('kandidat-karyawan');
		expect(resolveParticipantTypeByAccount('raka.pratama@email.com')).toBe('kandidat-karyawan');
		expect(resolveParticipantTypeByAccount('kandidat.ops@email.com')).toBe('kandidat-karyawan');
		expect(resolveParticipantTypeByAccount('REC01001')).toBe('kandidat-karyawan');
		expect(resolveParticipantTypeByAccount('REC-01')).toBe('kandidat-karyawan');
	});

	it('defines HR assessment purposes (EMP-01..EMP-07 and REC-01..REC-03)', () => {
		expect(EMPLOYEE_ASSESSMENT_PURPOSES.map((p) => p.code)).toEqual([
			'EMP-01',
			'EMP-02',
			'EMP-03',
			'EMP-04',
			'EMP-05',
			'EMP-06',
			'EMP-07'
		]);
		expect(RECRUITMENT_ASSESSMENT_PURPOSES.map((p) => p.code)).toEqual([
			'REC-01',
			'REC-02',
			'REC-03'
		]);
		expect(ASSESSMENT_PURPOSES).toHaveLength(10);
	});

	it('aligns participant codes, Data Diri field sets, and readonly guards with HR SRS', () => {
		expect(PARTICIPANT_CONFIGS.karyawan.code).toBe('EMP02261201');
		expect(PARTICIPANT_CONFIGS.karyawan.purposeCode).toBe('EMP-02');
		expect(PARTICIPANT_CONFIGS.karyawan.fields).toHaveLength(15);
		expect(PARTICIPANT_CONFIGS.karyawan.fields.some((f) => f.label === 'Usia')).toBe(false);

		expect(PARTICIPANT_CONFIGS['kandidat-karyawan'].code).toBe('REC01001');
		expect(PARTICIPANT_CONFIGS['kandidat-karyawan'].purposeCode).toBe('REC-01');
		expect(PARTICIPANT_CONFIGS['kandidat-karyawan'].fields).toHaveLength(12);
		for (const excluded of ['Candidate/Employee ID', 'NIK', 'Departemen', 'Site']) {
			expect(
				PARTICIPANT_CONFIGS['kandidat-karyawan'].fields.some((f) => f.label === excluded)
			).toBe(false);
		}

		expect(PARTICIPANT_CONFIGS['kandidat-magang'].code).toBe('REC02001');
		expect(PARTICIPANT_CONFIGS['kandidat-magang'].purposeCode).toBe('REC-02');
		expect(PARTICIPANT_CONFIGS['kandidat-magang'].fields).toHaveLength(12);
		for (const excluded of ['Candidate/Employee ID', 'NIK', 'Departemen', 'Site']) {
			expect(
				PARTICIPANT_CONFIGS['kandidat-magang'].fields.some((f) => f.label === excluded)
			).toBe(false);
		}

		for (const cfg of Object.values(PARTICIPANT_CONFIGS)) {
			const idField = cfg.fields.find((f) => f.label === 'Participant ID');
			const statusField = cfg.fields.find((f) => f.label === 'Status');
			expect(idField?.readonly).toBe(true);
			expect(statusField?.readonly).toBe(true);
		}
	});

	it('defines active/optional test statuses and valid test packages per participant type', () => {
		expect(ALL_TEST_CATALOG.kraepelin.status).toBe('Active');
		expect(ALL_TEST_CATALOG.papi.status).toBe('Active');
		expect(ALL_TEST_CATALOG.cfit.status).toBe('Active');
		expect(ALL_TEST_CATALOG.tiu.status).toBe('Active');
		expect(ALL_TEST_CATALOG.tbc.status).toBe('Optional');
		expect(ALL_TEST_CATALOG.papi.duration).toBe('Tanpa Batas Waktu');
		expect(ALL_TEST_CATALOG.tbc.code).toBe('T005');
		expect(PARTICIPANT_CONFIGS.karyawan.tests.map((t) => t.id)).toEqual([
			'kraepelin',
			'papi',
			'cfit'
		]);
		expect(PARTICIPANT_CONFIGS['kandidat-karyawan'].tests.map((t) => t.id)).toEqual([
			'kraepelin',
			'papi',
			'tiu',
			'tbc'
		]);
		expect(PARTICIPANT_CONFIGS['kandidat-magang'].tests.map((t) => t.id)).toEqual([
			'kraepelin',
			'papi',
			'cfit'
		]);
	});
});

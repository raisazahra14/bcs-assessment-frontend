import { describe, expect, it } from 'vitest';
import {
	ALL_TEST_CATALOG,
	PARTICIPANT_CONFIGS,
	resolveParticipantTypeByAccount
} from './participants';

describe('participants config & account resolution', () => {
	it('resolves kandidat.magang emails to kandidat-magang before generic kandidat check', () => {
		expect(resolveParticipantTypeByAccount('kandidat.magang@email.com')).toBe('kandidat-magang');
		expect(resolveParticipantTypeByAccount('nadia.putri@kampus.ac.id')).toBe('kandidat-magang');
		expect(resolveParticipantTypeByAccount('BCS-MGG-2026-019')).toBe('kandidat-magang');
		expect(resolveParticipantTypeByAccount('intern.supplychain@email.com')).toBe('kandidat-magang');
	});

	it('resolves internal karyawan and kandidat-karyawan accounts accurately', () => {
		expect(resolveParticipantTypeByAccount('raka.pratama@bcs-logistics.co.id')).toBe('karyawan');
		expect(resolveParticipantTypeByAccount('BCS-EMP-2026-112')).toBe('karyawan');
		expect(resolveParticipantTypeByAccount('dimas.wijaya@email.com')).toBe('kandidat-karyawan');
		expect(resolveParticipantTypeByAccount('raka.pratama@email.com')).toBe('kandidat-karyawan');
		expect(resolveParticipantTypeByAccount('kandidat.ops@email.com')).toBe('kandidat-karyawan');
		expect(resolveParticipantTypeByAccount('BCS-KND-2026-084')).toBe('kandidat-karyawan');
	});

	it('defines untimed PAPI duration, TBC module code, and valid test packages per participant type', () => {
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

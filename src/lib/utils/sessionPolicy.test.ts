import { describe, expect, it } from 'vitest';
import {
	MAX_SESSIONS_BY_PARTICIPANT,
	SESSION_DURATION_SECONDS,
	buildSessionExpiredNotice,
	buildSessionLockedLoginError,
	canStartNewSession,
	getRemainingSessions,
	normalizeSessionAccountKey,
	recordSessionExpiration,
	recordSessionStart
} from './sessionPolicy';

describe('sessionPolicy (2-hour total session & participant quotas)', () => {
	it('configures 2-hour duration and max sessions per participant type', () => {
		expect(SESSION_DURATION_SECONDS).toBe(7200);
		expect(MAX_SESSIONS_BY_PARTICIPANT).toEqual({
			karyawan: 3,
			'kandidat-karyawan': 1,
			'kandidat-magang': 1
		});
		expect(normalizeSessionAccountKey('  Raka.Pratama@BCS.co.id ')).toBe(
			'raka.pratama@bcs.co.id'
		);
	});

	it('locks kandidat-karyawan and kandidat-magang permanently after 1 expired session', () => {
		for (const candidateType of ['kandidat-karyawan', 'kandidat-magang'] as const) {
			expect(canStartNewSession(undefined, candidateType)).toBe(true);
			expect(getRemainingSessions(undefined, candidateType)).toBe(1);

			const started = recordSessionStart(undefined, candidateType);
			expect(started.usedSessions).toBe(1);
			expect(started.locked).toBe(false);

			const expired = recordSessionExpiration(started, candidateType, '2026-12-15T06:00:00.000Z');
			expect(expired.expiredCount).toBe(1);
			expect(expired.locked).toBe(true);
			expect(getRemainingSessions(expired, candidateType)).toBe(0);
			expect(canStartNewSession(expired, candidateType)).toBe(false);
			expect(buildSessionExpiredNotice(candidateType, expired)).toContain('terkunci');
			expect(buildSessionLockedLoginError(candidateType)).toContain('kandidat');
		}
	});

	it('allows candidate normal logout & re-login when session has not expired', () => {
		const type = 'kandidat-karyawan' as const;
		const started = recordSessionStart(undefined, type);
		expect(started.usedSessions).toBe(1);
		expect(started.expiredCount).toBe(0);
		expect(started.locked).toBe(false);
		expect(canStartNewSession(started, type)).toBe(true);

		const reLoggedIn = recordSessionStart(started, type);
		expect(reLoggedIn.usedSessions).toBe(1);
		expect(reLoggedIn.expiredCount).toBe(0);
		expect(reLoggedIn.locked).toBe(false);
		expect(canStartNewSession(reLoggedIn, type)).toBe(true);
	});

	it('allows karyawan internal up to 3 total sessions (1 initial + 2 re-logins) before locking', () => {
		const type = 'karyawan' as const;

		// Session 1 (initial login -> expires -> 2 left)
		let quota = recordSessionStart(undefined, type);
		expect(quota.usedSessions).toBe(1);
		quota = recordSessionExpiration(quota, type, '2026-12-15T06:00:00.000Z');
		expect(quota.locked).toBe(false);
		expect(getRemainingSessions(quota, type)).toBe(2);
		expect(canStartNewSession(quota, type)).toBe(true);
		expect(buildSessionExpiredNotice(type, quota)).toContain('2 kali kesempatan login ulang');

		// Session 2 (1st re-login -> expires -> 1 left)
		quota = recordSessionStart(quota, type);
		expect(quota.usedSessions).toBe(2);
		quota = recordSessionExpiration(quota, type, '2026-12-15T08:00:00.000Z');
		expect(quota.locked).toBe(false);
		expect(getRemainingSessions(quota, type)).toBe(1);
		expect(canStartNewSession(quota, type)).toBe(true);
		expect(buildSessionExpiredNotice(type, quota)).toContain('1 kali kesempatan login ulang');

		// Session 3 (2nd re-login -> expires -> 0 left, locked)
		quota = recordSessionStart(quota, type);
		expect(quota.usedSessions).toBe(3);
		quota = recordSessionExpiration(quota, type, '2026-12-15T10:00:00.000Z');
		expect(quota.locked).toBe(true);
		expect(getRemainingSessions(quota, type)).toBe(0);
		expect(canStartNewSession(quota, type)).toBe(false);
		expect(buildSessionExpiredNotice(type, quota)).toContain('terkunci');
		expect(buildSessionLockedLoginError(type)).toContain('3 sesi');
	});
});

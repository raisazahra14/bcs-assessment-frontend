import { describe, expect, it, vi } from 'vitest';
import { resolveServerSession, resolveServerSessionDetailed } from './serverSession';

describe('resolveServerSession', () => {
	it('returns null without calling fetch when backendBase is empty', async () => {
		const fetchMock = vi.fn<typeof fetch>();
		const result = await resolveServerSession('bcs_session=abc', '', fetchMock);
		expect(result).toBeNull();
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('forwards sessionExpiresAt, serverNow, progress, submission, and normalized participantConfig', async () => {
		const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
			new Response(
				JSON.stringify({
					username: 'dimas@email.com',
					participantType: 'kandidat-karyawan',
					participantConfig: {
						type: 'kandidat-karyawan',
						label: 'Kandidat — Karyawan',
						tests: [{ id: 'tiu', name: 'TIU 5' }]
					},
					progress: {
						tiu: { status: 'completed', answeredCount: 30, totalCount: 30 }
					},
					submission: {
						receiptId: 'BCS-ASM-2026-1234',
						submittedAt: '2026-12-17T08:00:00.000Z',
						participantType: 'kandidat-karyawan',
						candidateName: 'Dimas',
						candidateCode: 'REC01001',
						completedTests: ['tiu']
					},
					serverNow: '2026-12-17T08:00:00.000Z',
					sessionExpiresAt: '2026-12-17T10:00:00.000Z'
				}),
				{ status: 200, headers: { 'Content-Type': 'application/json' } }
			)
		);

		const session = await resolveServerSession(
			'bcs_session=token123',
			'http://127.0.0.1:8080',
			fetchMock
		);

		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(fetchMock.mock.calls[0][0]).toBe('http://127.0.0.1:8080/api/auth/session');
		expect(session).not.toBeNull();
		expect(session?.sessionExpiresAt).toBe('2026-12-17T10:00:00.000Z');
		expect(session?.serverNow).toBe('2026-12-17T08:00:00.000Z');
		expect(session?.progress?.tiu?.status).toBe('completed');
		expect(session?.submission?.receiptId).toBe('BCS-ASM-2026-1234');
		expect(session?.participantConfig.shortLabel).toBe('Kandidat — Karyawan');
	});

	it('returns null on 401, invalid payloads, network failures, or timeout', async () => {
		const unauthorizedFetch = vi
			.fn<typeof fetch>()
			.mockResolvedValue(new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 }));
		expect(
			await resolveServerSession('bcs_session=expired', 'http://127.0.0.1:8080', unauthorizedFetch)
		).toBeNull();

		const invalidPayloadFetch = vi
			.fn<typeof fetch>()
			.mockResolvedValue(new Response(JSON.stringify({ username: 'user1' }), { status: 200 }));
		expect(
			await resolveServerSession('bcs_session=bad', 'http://127.0.0.1:8080', invalidPayloadFetch)
		).toBeNull();

		const failedFetch = vi.fn<typeof fetch>().mockRejectedValue(new Error('ECONNREFUSED'));
		expect(
			await resolveServerSession('bcs_session=err', 'http://127.0.0.1:8080', failedFetch)
		).toBeNull();

		const timeoutFetch = vi.fn<typeof fetch>().mockImplementation(
			(_input, init) =>
				new Promise<Response>((_resolve, reject) => {
					init?.signal?.addEventListener('abort', () => {
						reject(new DOMException('The operation was aborted.', 'AbortError'));
					});
				})
		);
		expect(
			await resolveServerSession('bcs_session=slow', 'http://127.0.0.1:8080', timeoutFetch, 20)
		).toBeNull();
	});

	it('extracts expiredNotice metadata from 401 SESSION_EXPIRED responses', async () => {
		const expiredFetch = vi.fn<typeof fetch>().mockResolvedValue(
			new Response(
				JSON.stringify({
					message: 'Batas waktu sesi 2 jam telah habis.',
					code: 'SESSION_EXPIRED',
					details: {
						locked: false,
						remainingSessions: 2,
						expiredAt: '2026-12-18T03:00:00.000Z',
						message:
							'Batas waktu sesi 2 jam telah habis. Anda masih memiliki 2 kali kesempatan login ulang lagi.'
					}
				}),
				{ status: 401, headers: { 'Content-Type': 'application/json' } }
			)
		);

		const res = await resolveServerSessionDetailed(
			'bcs_session=expired-token',
			'http://127.0.0.1:8080',
			expiredFetch
		);

		expect(res.session).toBeNull();
		expect(res.expiredNotice).toEqual({
			message:
				'Batas waktu sesi 2 jam telah habis. Anda masih memiliki 2 kali kesempatan login ulang lagi.',
			locked: false,
			remainingSessions: 2,
			expiredAt: '2026-12-18T03:00:00.000Z'
		});

		const plainUnauthorizedFetch = vi.fn<typeof fetch>().mockResolvedValue(
			new Response(JSON.stringify({ message: 'Unauthorized', code: 'UNAUTHORIZED' }), {
				status: 401,
				headers: { 'Content-Type': 'application/json' }
			})
		);
		const plainRes = await resolveServerSessionDetailed(
			'bcs_session=bad-token',
			'http://127.0.0.1:8080',
			plainUnauthorizedFetch
		);
		expect(plainRes).toEqual({ session: null, expiredNotice: null });
	});

	it('preserves hasSchedule=false, scheduleMessage, empty tests, and no sessionExpiresAt for unscheduled Presensi employees', async () => {
		const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
			new Response(
				JSON.stringify({
					username: 'karyawan.baru@bcs-logistics.co.id',
					participantType: 'karyawan',
					hasSchedule: false,
					scheduleMessage: 'Anda tidak memiliki jadwal assessment/psikolog.',
					serverNow: '2026-12-22T04:00:00.000Z',
					participantConfig: {
						type: 'karyawan',
						label: 'Karyawan (Internal)',
						shortLabel: 'Karyawan',
						code: 'BCS-EMP-UNSCH-42',
						roleDescription: 'Sesi Asesmen PT Buana Centra Swakarsa',
						fields: [{ label: 'Nama Lengkap', value: 'Budi Santoso', type: 'text' }],
						tests: []
					},
					progress: {},
					submission: null
				}),
				{ status: 200, headers: { 'Content-Type': 'application/json' } }
			)
		);

		const res = await resolveServerSessionDetailed(
			'bcs_session=presensi-tok',
			'http://127.0.0.1:8080',
			fetchMock
		);

		expect(res.expiredNotice).toBeNull();
		expect(res.session?.hasSchedule).toBe(false);
		expect(res.session?.scheduleMessage).toBe('Anda tidak memiliki jadwal assessment/psikolog.');
		expect(res.session?.participantConfig.tests).toEqual([]);
		expect(res.session?.sessionExpiresAt).toBeUndefined();
	});

	it('extracts authErrorMessage from 401 ACCOUNT_INACTIVE responses', async () => {
		const inactiveFetch = vi.fn<typeof fetch>().mockResolvedValue(
			new Response(
				JSON.stringify({
					message: 'Akun Presensi Anda tidak aktif.',
					code: 'ACCOUNT_INACTIVE'
				}),
				{ status: 401, headers: { 'Content-Type': 'application/json' } }
			)
		);

		const res = await resolveServerSessionDetailed(
			'bcs_session=inactive-token',
			'http://127.0.0.1:8080',
			inactiveFetch
		);

		expect(res).toEqual({
			session: null,
			expiredNotice: null,
			authErrorMessage: 'Akun Presensi Anda tidak aktif.'
		});
	});
});

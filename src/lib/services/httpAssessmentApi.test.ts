import { describe, expect, it, vi } from 'vitest';
import { ApiError, createHttpAssessmentApi, normalizeProxyMediaUrl } from './assessmentApi';

function jsonResponse(body: unknown, status = 200, statusText = 'OK'): Response {
	return new Response(status === 204 ? null : JSON.stringify(body), {
		status,
		statusText,
		headers: { 'Content-Type': 'application/json' }
	});
}

describe('httpAssessmentApi', () => {
	it('sends credentials and normalizes participantConfig from assignedTestIds on login', async () => {
		const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
			jsonResponse({
				username: 'nadia@bcs.co.id',
				participantType: 'kandidat-magang',
				assignedTestIds: ['kraepelin', 'cfit']
			})
		);

		const api = createHttpAssessmentApi({
			baseUrl: 'https://api.example.com/',
			fetchFn: fetchMock
		});

		const res = await api.login({
			username: 'nadia@bcs.co.id',
			password: 'secret',
			captchaToken: '123456',
			captchaChallengeId: 'ch-1'
		});

		expect(fetchMock).toHaveBeenCalledTimes(1);
		const [url, init] = fetchMock.mock.calls[0];
		expect(url).toBe('https://api.example.com/api/auth/login');
		expect(init?.method).toBe('POST');
		expect(init?.credentials).toBe('include');
		expect(res.participantConfig?.tests.map((t) => t.id)).toEqual(['kraepelin', 'cfit']);
	});

	it('preserves hasSchedule=false, scheduleMessage, and empty tests for unscheduled Presensi employee login', async () => {
		const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
			jsonResponse({
				username: 'budi@bcs-logistics.co.id',
				participantType: 'karyawan',
				hasSchedule: false,
				scheduleMessage: 'Anda tidak memiliki jadwal assessment/psikolog.',
				serverNow: '2026-12-22T04:00:00.000Z',
				participantConfig: {
					type: 'karyawan',
					label: 'Karyawan (Internal)',
					shortLabel: 'Karyawan',
					code: 'BCS-EMP-UNSCH-12',
					roleDescription: 'Sesi Asesmen PT Buana Centra Swakarsa',
					fields: [{ label: 'Nama Lengkap', value: 'Budi', type: 'text' }],
					tests: []
				},
				progress: {},
				submission: null
			})
		);

		const api = createHttpAssessmentApi({
			baseUrl: 'https://api.example.com',
			fetchFn: fetchMock
		});

		const res = await api.login({
			username: 'budi@bcs-logistics.co.id',
			password: 'secret',
			captchaToken: '123456',
			captchaChallengeId: 'ch-2'
		});

		expect(res.hasSchedule).toBe(false);
		expect(res.scheduleMessage).toBe('Anda tidak memiliki jadwal assessment/psikolog.');
		expect(res.participantConfig?.tests).toEqual([]);
		expect(res.sessionExpiresAt).toBeUndefined();
	});

	it('returns null when getSession receives HTTP 401 and invokes onUnauthorized', async () => {
		const onUnauthorized = vi.fn();
		const fetchMock = vi
			.fn<typeof fetch>()
			.mockResolvedValue(jsonResponse({ message: 'Unauthorized' }, 401, 'Unauthorized'));

		const api = createHttpAssessmentApi({
			baseUrl: 'https://api.example.com',
			fetchFn: fetchMock,
			onUnauthorized
		});

		const session = await api.getSession();
		expect(session).toBeNull();
		expect(onUnauthorized).toHaveBeenCalledTimes(1);
		expect(onUnauthorized.mock.calls[0][0]).toBeInstanceOf(ApiError);
	});

	it('forwards ApiError with SESSION_EXPIRED code and details to onUnauthorized', async () => {
		const onUnauthorized = vi.fn();
		const details = {
			locked: true,
			remainingSessions: 0,
			usedSessions: 1,
			maxSessions: 1,
			expiredAt: '2026-12-18T02:00:00.000Z'
		};
		const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
			jsonResponse(
				{
					message: 'Batas waktu sesi 2 jam telah habis.',
					code: 'SESSION_EXPIRED',
					details
				},
				401,
				'Unauthorized'
			)
		);

		const api = createHttpAssessmentApi({
			baseUrl: '',
			fetchFn: fetchMock,
			onUnauthorized
		});

		await expect(api.getCfitPackage()).rejects.toMatchObject({
			status: 401,
			code: 'SESSION_EXPIRED',
			details
		});
		expect(onUnauthorized).toHaveBeenCalledTimes(1);
		expect(onUnauthorized.mock.calls[0][0]).toMatchObject({
			status: 401,
			code: 'SESSION_EXPIRED',
			message: 'Batas waktu sesi 2 jam telah habis.',
			details
		});
	});

	it('throws ApiError with backend message on non-OK responses', async () => {
		const fetchMock = vi
			.fn<typeof fetch>()
			.mockImplementation(async () =>
				jsonResponse({ message: 'Kode captcha salah.', code: 'BAD_CAPTCHA' }, 400)
			);

		const api = createHttpAssessmentApi({ fetchFn: fetchMock });

		await expect(api.getCaptchaChallenge()).rejects.toMatchObject({
			name: 'ApiError',
			status: 400,
			code: 'BAD_CAPTCHA',
			message: 'Kode captcha salah.'
		});
		await expect(api.getCaptchaChallenge()).rejects.toBeInstanceOf(ApiError);
	});

	it('maps all assessment and test endpoints to expected paths and HTTP methods', async () => {
		const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => jsonResponse({ ok: true }));
		const api = createHttpAssessmentApi({ baseUrl: 'https://api.example.com', fetchFn: fetchMock });

		await api.getCaptchaChallenge();
		await api.getKraepelinBank();
		await api.getPapiPackage();
		await api.getCfitPackage();
		await api.getTiuPackage();
		await api.getTbcPackage();
		await api.startTest('tiu');
		await api.startTest('cfit', { subtestId: 2 });
		await api.updateProfile('karyawan', { Nama: 'Raka' });
		await api.submitTestResult({
			testId: 'tiu',
			participantType: 'kandidat-karyawan',
			username: 'dimas@email.com',
			answeredCount: 30,
			totalCount: 30,
			answers: { 0: 'A' },
			completedAt: '2026-12-09T10:00:00.000Z'
		});
		await api.finalizeAssessment({
			participantType: 'kandidat-karyawan',
			username: 'dimas@email.com',
			candidateName: 'Dimas',
			candidateCode: 'REC01001',
			profile: {},
			completedTests: ['tiu'],
			testAnswers: {}
		});
		await api.logout();

		const calls = fetchMock.mock.calls.map(([u, i]) => `${i?.method ?? 'GET'} ${u}`);
		expect(calls).toEqual([
			'GET https://api.example.com/api/auth/captcha',
			'GET https://api.example.com/api/tests/kraepelin',
			'GET https://api.example.com/api/tests/papi',
			'GET https://api.example.com/api/tests/cfit',
			'GET https://api.example.com/api/tests/tiu',
			'GET https://api.example.com/api/tests/tbc',
			'POST https://api.example.com/api/tests/tiu/start',
			'POST https://api.example.com/api/tests/cfit/start',
			'PATCH https://api.example.com/api/participant/profile',
			'POST https://api.example.com/api/tests/tiu/submit',
			'POST https://api.example.com/api/assessment/finalize',
			'POST https://api.example.com/api/auth/logout'
		]);

		const tiuStartCall = fetchMock.mock.calls[6];
		expect(tiuStartCall[1]?.body).toBe('{}');
		const cfitStartCall = fetchMock.mock.calls[7];
		expect(cfitStartCall[1]?.body).toBe('{"subtestId":2}');
	});

	it('normalizes signed /api/media URLs to relative paths in proxy mode', async () => {
		expect(
			normalizeProxyMediaUrl(
				'http://localhost:8080/api/media/cfit/abc-123.svg?pid=1&exp=999&sig=xyz',
				''
			)
		).toBe('/api/media/cfit/abc-123.svg?pid=1&exp=999&sig=xyz');

		expect(
			normalizeProxyMediaUrl(
				'http://localhost:8080/api/media/cfit/abc-123.svg?pid=1&exp=999&sig=xyz',
				'https://api.example.com'
			)
		).toBe('http://localhost:8080/api/media/cfit/abc-123.svg?pid=1&exp=999&sig=xyz');

		expect(normalizeProxyMediaUrl('/images/tiu5/1.svg', '')).toBe('/images/tiu5/1.svg');

		const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (input) => {
			if (String(input).endsWith('/api/tests/cfit')) {
				return jsonResponse({
					subtests: [],
					examples: {
						0: {
							subtestId: 0,
							stimulus: { imageUrl: 'http://localhost:8080/api/media/cfit/ex.svg?sig=1' },
							optionsMedia: { imageUrl: 'http://localhost:8080/api/media/cfit/ex-opt.svg?sig=2' },
							answerHint: 'A'
						}
					},
					items: {
						'0-0': {
							subtestId: 0,
							questionIndex: 0,
							stimulus: { imageUrl: 'http://localhost:8080/api/media/cfit/q1.svg?sig=3' },
							optionsMedia: { imageUrl: 'http://localhost:8080/api/media/cfit/o1.svg?sig=4' }
						}
					}
				});
			}
			return jsonResponse({
				durationSeconds: 420,
				totalQuestions: 1,
				example: {
					index: 0,
					category: 'Analogi',
					prompt: 'P',
					stimuli: [{ imageUrl: 'http://localhost:8080/api/media/tiu/ex.svg?sig=5' }],
					questionIndex: 3,
					options: [{ key: 'A', media: { imageUrl: 'http://localhost:8080/api/media/tiu/exa.svg?sig=6' } }],
					answerHint: 'A'
				},
				items: [
					{
						index: 0,
						category: 'Analogi',
						prompt: 'P',
						stimuli: [
							{ imageUrl: 'http://localhost:8080/api/media/tiu/s1.svg?sig=7' },
							{ svg: '<svg></svg>' }
						],
						questionIndex: 3,
						options: [{ key: 'A', media: { imageUrl: 'http://localhost:8080/api/media/tiu/o1.svg?sig=8' } }]
					}
				]
			});
		});

		const proxyApi = createHttpAssessmentApi({ baseUrl: '', fetchFn: fetchMock });
		const cfit = await proxyApi.getCfitPackage();
		expect(cfit.examples[0].stimulus.imageUrl).toBe('/api/media/cfit/ex.svg?sig=1');
		expect(cfit.examples[0].optionsMedia?.imageUrl).toBe('/api/media/cfit/ex-opt.svg?sig=2');
		expect(cfit.items['0-0'].stimulus.imageUrl).toBe('/api/media/cfit/q1.svg?sig=3');
		expect(cfit.items['0-0'].optionsMedia?.imageUrl).toBe('/api/media/cfit/o1.svg?sig=4');

		const tiu = await proxyApi.getTiuPackage();
		expect(tiu.example.stimuli[0].imageUrl).toBe('/api/media/tiu/ex.svg?sig=5');
		expect(tiu.example.options[0].media.imageUrl).toBe('/api/media/tiu/exa.svg?sig=6');
		expect(tiu.items[0].stimuli[0].imageUrl).toBe('/api/media/tiu/s1.svg?sig=7');
		expect(tiu.items[0].options[0].media.imageUrl).toBe('/api/media/tiu/o1.svg?sig=8');
	});

	it('does not invoke onUnauthorized when login receives HTTP 401', async () => {
		const onUnauthorized = vi.fn();
		const fetchMock = vi
			.fn<typeof fetch>()
			.mockResolvedValue(jsonResponse({ message: 'Username atau password salah.' }, 401, 'Unauthorized'));

		const api = createHttpAssessmentApi({
			baseUrl: 'https://api.example.com',
			fetchFn: fetchMock,
			onUnauthorized
		});

		await expect(
			api.login({ username: 'user1', password: 'wrong' })
		).rejects.toMatchObject({
			name: 'ApiError',
			status: 401,
			message: 'Username atau password salah.'
		});
		expect(onUnauthorized).not.toHaveBeenCalled();
	});

	it('throws ApiError 408 REQUEST_TIMEOUT when request exceeds timeoutMs', async () => {
		const fetchMock = vi.fn<typeof fetch>().mockImplementation(
			(_input, init) =>
				new Promise<Response>((_resolve, reject) => {
					init?.signal?.addEventListener('abort', () => {
						reject(new DOMException('The operation was aborted.', 'AbortError'));
					});
				})
		);

		const api = createHttpAssessmentApi({
			baseUrl: 'https://api.example.com',
			fetchFn: fetchMock,
			timeoutMs: 20
		});

		await expect(api.getCfitPackage()).rejects.toMatchObject({
			name: 'ApiError',
			status: 408,
			code: 'REQUEST_TIMEOUT'
		});
	});

	it('throws ApiError 0 NETWORK_ERROR on fetch network failure', async () => {
		const fetchMock = vi
			.fn<typeof fetch>()
			.mockRejectedValue(new TypeError('Failed to fetch'));

		const api = createHttpAssessmentApi({
			baseUrl: 'https://api.example.com',
			fetchFn: fetchMock
		});

		await expect(api.getTiuPackage()).rejects.toMatchObject({
			name: 'ApiError',
			status: 0,
			code: 'NETWORK_ERROR'
		});
	});

	it('throws ApiError 403 NO_ASSESSMENT_SCHEDULE and invokes onForbidden on guarded endpoints', async () => {
		const onForbidden = vi.fn();
		const message = 'Anda tidak memiliki jadwal assessment/psikolog.';
		const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () =>
			jsonResponse({ message, code: 'NO_ASSESSMENT_SCHEDULE' }, 403, 'Forbidden')
		);

		const api = createHttpAssessmentApi({
			baseUrl: 'https://api.example.com',
			fetchFn: fetchMock,
			onForbidden
		});

		await expect(api.getKraepelinBank()).rejects.toMatchObject({
			name: 'ApiError',
			status: 403,
			code: 'NO_ASSESSMENT_SCHEDULE',
			message
		});
		await expect(api.updateProfile('karyawan', { Nama: 'Budi' })).rejects.toMatchObject({
			name: 'ApiError',
			status: 403,
			code: 'NO_ASSESSMENT_SCHEDULE',
			message
		});
		await expect(
			api.finalizeAssessment({
				participantType: 'karyawan',
				username: 'budi@bcs-logistics.co.id',
				candidateName: 'Budi',
				candidateCode: 'BCS-EMP-UNSCH-12',
				profile: {},
				completedTests: [],
				testAnswers: {}
			})
		).rejects.toMatchObject({
			name: 'ApiError',
			status: 403,
			code: 'NO_ASSESSMENT_SCHEDULE',
			message
		});

		expect(onForbidden).toHaveBeenCalledTimes(3);
		for (const call of onForbidden.mock.calls) {
			expect(call[0]).toBeInstanceOf(ApiError);
			expect(call[0]).toMatchObject({
				status: 403,
				code: 'NO_ASSESSMENT_SCHEDULE',
				message
			});
		}
	});

	it('handles 401 ACCOUNT_INACTIVE differently on login vs authenticated endpoints', async () => {
		const onUnauthorized = vi.fn();
		const message = 'Akun Presensi atau status karyawan Anda tidak aktif.';
		const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () =>
			jsonResponse({ message, code: 'ACCOUNT_INACTIVE' }, 401, 'Unauthorized')
		);

		const api = createHttpAssessmentApi({
			baseUrl: 'https://api.example.com',
			fetchFn: fetchMock,
			onUnauthorized
		});

		await expect(
			api.login({ username: 'nonaktif@bcs-logistics.co.id', password: 'secret' })
		).rejects.toMatchObject({
			name: 'ApiError',
			status: 401,
			code: 'ACCOUNT_INACTIVE',
			message
		});
		expect(onUnauthorized).not.toHaveBeenCalled();

		await expect(api.getCfitPackage()).rejects.toMatchObject({
			name: 'ApiError',
			status: 401,
			code: 'ACCOUNT_INACTIVE',
			message
		});
		expect(onUnauthorized).toHaveBeenCalledTimes(1);
		expect(onUnauthorized.mock.calls[0][0]).toMatchObject({
			status: 401,
			code: 'ACCOUNT_INACTIVE',
			message
		});
	});
});

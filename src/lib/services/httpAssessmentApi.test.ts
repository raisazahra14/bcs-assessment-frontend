import { describe, expect, it, vi } from 'vitest';
import { ApiError, createHttpAssessmentApi } from './assessmentApi';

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
			'PATCH https://api.example.com/api/participant/profile',
			'POST https://api.example.com/api/tests/tiu/submit',
			'POST https://api.example.com/api/assessment/finalize',
			'POST https://api.example.com/api/auth/logout'
		]);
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
});

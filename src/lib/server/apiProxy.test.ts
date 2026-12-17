import { describe, expect, it, vi } from 'vitest';
import {
	isApiPath,
	isCrossOriginDirectApi,
	normalizeBackendUrl,
	proxyApiRequest,
	resolveProxyBackendBase
} from './apiProxy';

describe('apiProxy helpers', () => {
	it('normalizes valid http/https backend URLs and rejects invalid ones', () => {
		expect(normalizeBackendUrl('  https://api.bcs.co.id/// ')).toBe('https://api.bcs.co.id');
		expect(normalizeBackendUrl('http://localhost:8080/v1/')).toBe('http://localhost:8080/v1');
		expect(normalizeBackendUrl('')).toBe('');
		expect(normalizeBackendUrl('   ')).toBe('');
		expect(normalizeBackendUrl('ftp://api.bcs.co.id')).toBe('');
		expect(normalizeBackendUrl('not-a-url')).toBe('');
	});

	it('resolves proxy backend preferring BACKEND_API_URL, falling back to VITE_API_BASE_URL, and guarding self-loops', () => {
		expect(
			resolveProxyBackendBase(
				'http://backend:8080/',
				'https://public-api.bcs.co.id',
				'https://app.bcs.co.id'
			)
		).toBe('http://backend:8080');

		expect(
			resolveProxyBackendBase('', 'https://public-api.bcs.co.id/', 'https://app.bcs.co.id')
		).toBe('https://public-api.bcs.co.id');

		expect(
			resolveProxyBackendBase('https://app.bcs.co.id', '', 'https://app.bcs.co.id')
		).toBe('');

		expect(
			resolveProxyBackendBase('', 'https://app.bcs.co.id', 'https://app.bcs.co.id')
		).toBe('');

		expect(resolveProxyBackendBase('', '', 'https://app.bcs.co.id')).toBe('');
	});

	it('detects cross-origin direct API configuration accurately', () => {
		expect(isCrossOriginDirectApi('', 'https://app.bcs.co.id')).toBe(false);
		expect(isCrossOriginDirectApi('https://app.bcs.co.id', 'https://app.bcs.co.id')).toBe(false);
		expect(isCrossOriginDirectApi('https://api.bcs.co.id', 'https://app.bcs.co.id')).toBe(true);
	});

	it('matches /api paths strictly at namespace boundary', () => {
		expect(isApiPath('/api')).toBe(true);
		expect(isApiPath('/api/auth/login')).toBe(true);
		expect(isApiPath('/api/tests/tiu/submit')).toBe(true);
		expect(isApiPath('/api-docs')).toBe(false);
		expect(isApiPath('/login')).toBe(false);
		expect(isApiPath('/')).toBe(false);
	});

	it('returns 503 JSON when backendBaseUrl is empty', async () => {
		const res = await proxyApiRequest({
			request: new Request('https://app.bcs.co.id/api/auth/session'),
			url: new URL('https://app.bcs.co.id/api/auth/session'),
			backendBaseUrl: ''
		});

		expect(res.status).toBe(503);
		expect(await res.json()).toEqual({
			message: 'Konfigurasi BACKEND_API_URL belum diatur pada server.',
			code: 'BACKEND_NOT_CONFIGURED'
		});
	});

	it('forwards method, query string, body, cookies, forwarding headers, and strips hop-by-hop headers', async () => {
		const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (_input, init) => {
			const upstreamHeaders = new Headers({
				'content-type': 'application/json',
				'content-encoding': 'gzip',
				'content-length': '999',
				'transfer-encoding': 'chunked'
			});
			upstreamHeaders.append('set-cookie', 'bcs_session=abc; Path=/; HttpOnly');
			upstreamHeaders.append('set-cookie', 'bcs_csrf=xyz; Path=/; SameSite=Lax');

			expect(init?.method).toBe('POST');
			expect(init?.redirect).toBe('manual');

			const sentHeaders = new Headers(init?.headers);
			expect(sentHeaders.get('host')).toBeNull();
			expect(sentHeaders.get('content-length')).toBeNull();
			expect(sentHeaders.get('cookie')).toBe('existing=1');
			expect(sentHeaders.get('content-type')).toBe('application/json');
			expect(sentHeaders.get('x-forwarded-host')).toBe('app.bcs.co.id');
			expect(sentHeaders.get('x-forwarded-proto')).toBe('https');
			expect(sentHeaders.get('x-forwarded-for')).toBe('203.0.113.10');

			const bodyText = new TextDecoder().decode(init?.body as ArrayBuffer);
			expect(bodyText).toBe('{"username":"user1"}');

			return new Response(JSON.stringify({ ok: true }), {
				status: 200,
				headers: upstreamHeaders
			});
		});

		const req = new Request('https://app.bcs.co.id/api/auth/login?mode=prod', {
			method: 'POST',
			headers: {
				host: 'app.bcs.co.id',
				'content-length': '20',
				'content-type': 'application/json',
				cookie: 'existing=1'
			},
			body: '{"username":"user1"}'
		});

		const res = await proxyApiRequest({
			request: req,
			url: new URL('https://app.bcs.co.id/api/auth/login?mode=prod'),
			backendBaseUrl: 'http://127.0.0.1:8080',
			clientAddress: '203.0.113.10',
			fetchFn: fetchMock
		});

		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(fetchMock.mock.calls[0][0]).toBe('http://127.0.0.1:8080/api/auth/login?mode=prod');
		expect(res.status).toBe(200);
		expect(res.headers.get('content-encoding')).toBeNull();
		expect(res.headers.get('content-length')).toBeNull();
		expect(res.headers.get('transfer-encoding')).toBeNull();
		expect(res.headers.getSetCookie()).toEqual([
			'bcs_session=abc; Path=/; HttpOnly',
			'bcs_csrf=xyz; Path=/; SameSite=Lax'
		]);
		expect(await res.json()).toEqual({ ok: true });
	});

	it('handles 204 No Content cleanly and returns 502 on upstream failure', async () => {
		const noContentFetch = vi
			.fn<typeof fetch>()
			.mockResolvedValue(new Response(null, { status: 204 }));

		const res204 = await proxyApiRequest({
			request: new Request('https://app.bcs.co.id/api/auth/logout', { method: 'POST' }),
			url: new URL('https://app.bcs.co.id/api/auth/logout'),
			backendBaseUrl: 'http://127.0.0.1:8080',
			fetchFn: noContentFetch
		});
		expect(res204.status).toBe(204);
		expect(res204.body).toBeNull();

		const failingFetch = vi.fn<typeof fetch>().mockRejectedValue(new Error('ECONNREFUSED'));
		const res502 = await proxyApiRequest({
			request: new Request('https://app.bcs.co.id/api/auth/captcha'),
			url: new URL('https://app.bcs.co.id/api/auth/captcha'),
			backendBaseUrl: 'http://127.0.0.1:8080',
			fetchFn: failingFetch
		});
		expect(res502.status).toBe(502);
		expect(await res502.json()).toEqual({
			message: 'Layanan backend sedang tidak dapat dijangkau.',
			code: 'UPSTREAM_UNAVAILABLE'
		});
	});

	it('returns 504 UPSTREAM_TIMEOUT when upstream exceeds timeoutMs', async () => {
		const hangingFetch = vi.fn<typeof fetch>().mockImplementation(
			(_input, init) =>
				new Promise<Response>((_resolve, reject) => {
					init?.signal?.addEventListener('abort', () => {
						reject(new DOMException('The operation was aborted.', 'AbortError'));
					});
				})
		);

		const res504 = await proxyApiRequest({
			request: new Request('https://app.bcs.co.id/api/tests/cfit'),
			url: new URL('https://app.bcs.co.id/api/tests/cfit'),
			backendBaseUrl: 'http://127.0.0.1:8080',
			fetchFn: hangingFetch,
			timeoutMs: 20
		});

		expect(res504.status).toBe(504);
		expect(await res504.json()).toEqual({
			message: 'Layanan backend melebihi batas waktu respons.',
			code: 'UPSTREAM_TIMEOUT'
		});
	});
});

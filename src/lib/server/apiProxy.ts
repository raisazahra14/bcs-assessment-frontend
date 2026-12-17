const HOP_BY_HOP_REQUEST_HEADERS = new Set([
	'host',
	'connection',
	'keep-alive',
	'proxy-authenticate',
	'proxy-authorization',
	'te',
	'trailer',
	'transfer-encoding',
	'upgrade',
	'content-length'
]);

const STRIPPED_RESPONSE_HEADERS = new Set([
	'connection',
	'keep-alive',
	'proxy-authenticate',
	'proxy-authorization',
	'te',
	'trailer',
	'transfer-encoding',
	'upgrade',
	'content-encoding',
	'content-length',
	'set-cookie'
]);

export interface ProxyApiRequestOptions {
	request: Request;
	url: URL;
	backendBaseUrl: string;
	clientAddress?: string;
	fetchFn?: typeof fetch;
	timeoutMs?: number;
}

/**
 * Normalizes a backend base URL by trimming whitespace, removing trailing slashes,
 * and validating that it uses http: or https: protocol.
 */
export function normalizeBackendUrl(raw?: string | null): string {
	const trimmed = (raw ?? '').trim().replace(/\/+$/, '');
	if (!trimmed) return '';
	try {
		const parsed = new URL(trimmed);
		if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
			return '';
		}
		return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
	} catch {
		return '';
	}
}

/**
 * Compares two URL strings by origin. Returns false on invalid URLs.
 */
export function isSameOrigin(urlA: string, urlB: string): boolean {
	try {
		return new URL(urlA).origin === new URL(urlB).origin;
	} catch {
		return false;
	}
}

/**
 * Returns true if the pathname targets the `/api` namespace.
 */
export function isApiPath(pathname: string): boolean {
	return pathname === '/api' || pathname.startsWith('/api/');
}

/**
 * Resolves the upstream backend base URL for server-side hooks and API proxying.
 * Prefers `BACKEND_API_URL`, falls back to `VITE_API_BASE_URL`, and guards against
 * self-proxy loops when the resolved target shares the incoming request origin.
 */
export function resolveProxyBackendBase(
	backendApiUrl?: string | null,
	publicApiBaseUrl?: string | null,
	requestOrigin?: string
): string {
	const resolved =
		normalizeBackendUrl(backendApiUrl) || normalizeBackendUrl(publicApiBaseUrl);
	if (!resolved) return '';
	if (requestOrigin && isSameOrigin(resolved, requestOrigin)) {
		return '';
	}
	return resolved;
}

/**
 * Returns true when `VITE_API_BASE_URL` points directly to a cross-origin backend,
 * meaning session cookies live on the backend origin rather than the SvelteKit origin.
 */
export function isCrossOriginDirectApi(
	publicApiBaseUrl?: string | null,
	requestOrigin?: string
): boolean {
	const normalized = normalizeBackendUrl(publicApiBaseUrl);
	return Boolean(normalized && requestOrigin && !isSameOrigin(normalized, requestOrigin));
}

function getSetCookies(headers: Headers): string[] {
	if (typeof headers.getSetCookie === 'function') {
		return headers.getSetCookie();
	}
	const single = headers.get('set-cookie');
	return single ? [single] : [];
}

/**
 * Proxies an incoming `/api/*` request to the configured production backend,
 * forwarding cookies, request body, forwarding headers, and multiple Set-Cookie headers.
 */
export async function proxyApiRequest(options: ProxyApiRequestOptions): Promise<Response> {
	const {
		request,
		url,
		backendBaseUrl,
		clientAddress,
		fetchFn = globalThis.fetch,
		timeoutMs = 30_000
	} = options;

	if (!backendBaseUrl) {
		return new Response(
			JSON.stringify({
				message: 'Konfigurasi BACKEND_API_URL belum diatur pada server.',
				code: 'BACKEND_NOT_CONFIGURED'
			}),
			{
				status: 503,
				headers: { 'Content-Type': 'application/json' }
			}
		);
	}

	const targetUrl = `${backendBaseUrl}${url.pathname}${url.search}`;
	const forwardHeaders = new Headers();

	request.headers.forEach((value, key) => {
		if (!HOP_BY_HOP_REQUEST_HEADERS.has(key.toLowerCase())) {
			forwardHeaders.set(key, value);
		}
	});

	if (!forwardHeaders.has('x-forwarded-host')) {
		forwardHeaders.set('x-forwarded-host', url.host);
	}
	if (!forwardHeaders.has('x-forwarded-proto')) {
		forwardHeaders.set('x-forwarded-proto', url.protocol.replace(/:$/, ''));
	}
	if (clientAddress) {
		const existing = forwardHeaders.get('x-forwarded-for');
		forwardHeaders.set('x-forwarded-for', existing ? `${existing}, ${clientAddress}` : clientAddress);
	}

	let body: ArrayBuffer | undefined;
	if (request.method !== 'GET' && request.method !== 'HEAD') {
		const rawBody = await request.arrayBuffer();
		body = rawBody.byteLength > 0 ? rawBody : undefined;
	}

	let upstream: Response;
	const controller = timeoutMs > 0 ? new AbortController() : null;
	let didTimeout = false;
	const timer =
		controller !== null
			? setTimeout(() => {
					didTimeout = true;
					controller.abort();
				}, timeoutMs)
			: null;

	try {
		upstream = await fetchFn(targetUrl, {
			method: request.method,
			headers: forwardHeaders,
			body,
			redirect: 'manual',
			signal: controller?.signal
		});
	} catch {
		if (didTimeout) {
			return new Response(
				JSON.stringify({
					message: 'Layanan backend melebihi batas waktu respons.',
					code: 'UPSTREAM_TIMEOUT'
				}),
				{
					status: 504,
					headers: { 'Content-Type': 'application/json' }
				}
			);
		}
		return new Response(
			JSON.stringify({
				message: 'Layanan backend sedang tidak dapat dijangkau.',
				code: 'UPSTREAM_UNAVAILABLE'
			}),
			{
				status: 502,
				headers: { 'Content-Type': 'application/json' }
			}
		);
	} finally {
		if (timer !== null) clearTimeout(timer);
	}

	const responseHeaders = new Headers();
	upstream.headers.forEach((value, key) => {
		if (!STRIPPED_RESPONSE_HEADERS.has(key.toLowerCase())) {
			responseHeaders.set(key, value);
		}
	});

	for (const cookie of getSetCookies(upstream.headers)) {
		responseHeaders.append('set-cookie', cookie);
	}

	const responseBody =
		upstream.status === 204 || upstream.status === 304 ? null : upstream.body;

	return new Response(responseBody, {
		status: upstream.status,
		statusText: upstream.statusText,
		headers: responseHeaders
	});
}

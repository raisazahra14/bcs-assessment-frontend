export class ApiError extends Error {
	readonly status: number;
	readonly code?: string;
	readonly details?: unknown;

	constructor(message: string, status: number, code?: string, details?: unknown) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
		this.code = code;
		this.details = details;
	}
}

export interface HttpClientOptions {
	baseUrl?: string;
	fetchFn?: typeof fetch;
	onUnauthorized?: (error: ApiError) => void;
	onForbidden?: (error: ApiError) => void;
	timeoutMs?: number;
}

export interface HttpRequestInit extends RequestInit {
	skipUnauthorizedCallback?: boolean;
	timeoutMs?: number;
}

export interface HttpClient {
	request<T>(path: string, init?: HttpRequestInit): Promise<T>;
}

function parseJsonSafe(rawText: string): unknown {
	if (!rawText) return undefined;
	try {
		return JSON.parse(rawText) as unknown;
	} catch {
		return undefined;
	}
}

function extractErrorMeta(
	payload: unknown,
	fallbackMessage: string
): { message: string; code?: string; details?: unknown } {
	if (payload && typeof payload === 'object') {
		const record = payload as Record<string, unknown>;
		const rawMsg =
			typeof record.message === 'string' && record.message.trim()
				? record.message.trim()
				: typeof record.error === 'string' && record.error.trim()
					? record.error.trim()
					: fallbackMessage;
		const code = typeof record.code === 'string' ? record.code : undefined;
		return {
			message: rawMsg,
			code,
			details: record.details
		};
	}
	return { message: fallbackMessage };
}

export function createHttpClient(options: HttpClientOptions = {}): HttpClient {
	const baseUrl = (options.baseUrl ?? '').trim().replace(/\/+$/, '');
	const fetchImpl = options.fetchFn ?? fetch;
	const defaultTimeoutMs = options.timeoutMs ?? 20_000;

	return {
		async request<T>(path: string, init: HttpRequestInit = {}): Promise<T> {
			const { skipUnauthorizedCallback = false, timeoutMs, ...restInit } = init;
			const effectiveTimeoutMs = timeoutMs ?? defaultTimeoutMs;
			const headers = new Headers(restInit.headers);
			if (!headers.has('Accept')) {
				headers.set('Accept', 'application/json');
			}
			if (
				restInit.body !== undefined &&
				!(typeof FormData !== 'undefined' && restInit.body instanceof FormData) &&
				!headers.has('Content-Type')
			) {
				headers.set('Content-Type', 'application/json');
			}

			const externalSignal = restInit.signal;
			const controller =
				effectiveTimeoutMs > 0 || externalSignal ? new AbortController() : null;
			let didTimeout = false;
			let timer: ReturnType<typeof setTimeout> | null = null;
			const abortFromExternal = () => controller?.abort(externalSignal?.reason);

			if (controller) {
				if (externalSignal) {
					if (externalSignal.aborted) {
						controller.abort(externalSignal.reason);
					} else {
						externalSignal.addEventListener('abort', abortFromExternal, { once: true });
					}
				}
				if (effectiveTimeoutMs > 0) {
					timer = setTimeout(() => {
						didTimeout = true;
						controller.abort();
					}, effectiveTimeoutMs);
				}
			}

			let response: Response;
			try {
				response = await fetchImpl(`${baseUrl}${path}`, {
					...restInit,
					credentials: 'include',
					headers,
					signal: controller ? controller.signal : externalSignal
				});
			} catch (err) {
				if (didTimeout) {
					throw new ApiError(
						'Koneksi ke server melebihi batas waktu. Silakan coba lagi.',
						408,
						'REQUEST_TIMEOUT'
					);
				}
				if (externalSignal?.aborted) {
					throw err;
				}
				throw new ApiError(
					'Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.',
					0,
					'NETWORK_ERROR'
				);
			} finally {
				if (timer !== null) clearTimeout(timer);
				if (externalSignal) {
					externalSignal.removeEventListener('abort', abortFromExternal);
				}
			}

			if (response.status === 204) {
				return undefined as T;
			}

			const rawText = await response.text();
			const parsed = parseJsonSafe(rawText);

			if (!response.ok) {
				const fallback = response.statusText || `Permintaan gagal (HTTP ${response.status}).`;
				const { message, code, details } = extractErrorMeta(parsed, fallback);
				const apiError = new ApiError(message, response.status, code, details);
				if (response.status === 401 && !skipUnauthorizedCallback) {
					options.onUnauthorized?.(apiError);
				}
				if (response.status === 403) {
					options.onForbidden?.(apiError);
				}
				throw apiError;
			}

			return parsed as T;
		}
	};
}

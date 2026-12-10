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
	onUnauthorized?: () => void;
}

export interface HttpClient {
	request<T>(path: string, init?: RequestInit): Promise<T>;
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

	return {
		async request<T>(path: string, init: RequestInit = {}): Promise<T> {
			const headers = new Headers(init.headers);
			if (!headers.has('Accept')) {
				headers.set('Accept', 'application/json');
			}
			if (
				init.body !== undefined &&
				!(typeof FormData !== 'undefined' && init.body instanceof FormData) &&
				!headers.has('Content-Type')
			) {
				headers.set('Content-Type', 'application/json');
			}

			const response = await fetchImpl(`${baseUrl}${path}`, {
				...init,
				credentials: 'include',
				headers
			});

			if (response.status === 204) {
				return undefined as T;
			}

			const rawText = await response.text();
			const parsed = parseJsonSafe(rawText);

			if (!response.ok) {
				if (response.status === 401) {
					options.onUnauthorized?.();
				}
				const fallback = response.statusText || `Permintaan gagal (HTTP ${response.status}).`;
				const { message, code, details } = extractErrorMeta(parsed, fallback);
				throw new ApiError(message, response.status, code, details);
			}

			return parsed as T;
		}
	};
}

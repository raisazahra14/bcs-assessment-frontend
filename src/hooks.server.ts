import { env } from '$env/dynamic/private';
import { redirect, type Handle } from '@sveltejs/kit';
import { API_BASE_URL, USE_MOCK_API } from '$lib/config/env';
import { VALID_TEST_IDS } from '$lib/config/testCatalog';
import {
	isApiPath,
	isCrossOriginDirectApi,
	proxyApiRequest,
	resolveProxyBackendBase
} from '$lib/server/apiProxy';
import {
	resolveServerSessionDetailed,
	type ServerSessionExpiredPayload
} from '$lib/server/serverSession';
import type { TestId } from '$lib/types/assessment';

const EXPIRED_NOTICE_COOKIE = 'bcs_session_expired_notice';
const AUTH_ERROR_NOTICE_COOKIE = 'bcs_auth_error_notice';

function parseExpiredNoticeCookie(raw?: string): ServerSessionExpiredPayload | null {
	if (!raw) return null;
	try {
		const parsed = JSON.parse(raw) as Partial<ServerSessionExpiredPayload> | null;
		if (
			parsed &&
			typeof parsed.message === 'string' &&
			typeof parsed.locked === 'boolean' &&
			typeof parsed.remainingSessions === 'number' &&
			typeof parsed.expiredAt === 'string'
		) {
			return {
				message: parsed.message,
				locked: parsed.locked,
				remainingSessions: parsed.remainingSessions,
				expiredAt: parsed.expiredAt
			};
		}
	} catch {
		return null;
	}
	return null;
}

const SECURITY_HEADERS: Record<string, string> = {
	'X-Frame-Options': 'DENY',
	'X-Content-Type-Options': 'nosniff',
	'Referrer-Policy': 'strict-origin-when-cross-origin'
};

function applySecurityHeaders(response: Response): Response {
	for (const [header, value] of Object.entries(SECURITY_HEADERS)) {
		if (!response.headers.has(header)) {
			response.headers.set(header, value);
		}
	}
	return response;
}

export const handle: Handle = async ({ event, resolve }) => {
	if (USE_MOCK_API) {
		event.locals.session = null;
		event.locals.hasSessionCookie = false;
		const response = await resolve(event);
		return applySecurityHeaders(response);
	}

	const backendBase = resolveProxyBackendBase(env.BACKEND_API_URL, API_BASE_URL, event.url.origin);

	if (isApiPath(event.url.pathname)) {
		let clientAddress: string | undefined;
		try {
			clientAddress = event.getClientAddress();
		} catch {
			clientAddress = undefined;
		}
		const proxied = await proxyApiRequest({
			request: event.request,
			url: event.url,
			backendBaseUrl: backendBase,
			clientAddress
		});
		return applySecurityHeaders(proxied);
	}

	const cookieName = (env.SESSION_COOKIE_NAME || 'bcs_session').trim();
	const sessionCookie = event.cookies.get(cookieName);
	event.locals.hasSessionCookie = Boolean(sessionCookie);
	event.locals.session = null;
	event.locals.sessionExpiredNotice = null;
	event.locals.authErrorMessage = null;

	if (event.url.pathname === '/login') {
		const rawFlash = event.cookies.get(EXPIRED_NOTICE_COOKIE);
		if (rawFlash) {
			event.cookies.delete(EXPIRED_NOTICE_COOKIE, { path: '/' });
			event.locals.sessionExpiredNotice = parseExpiredNoticeCookie(rawFlash);
		}
		const rawAuthError = event.cookies.get(AUTH_ERROR_NOTICE_COOKIE);
		if (rawAuthError) {
			event.cookies.delete(AUTH_ERROR_NOTICE_COOKIE, { path: '/' });
			const trimmedAuthError = rawAuthError.trim();
			event.locals.authErrorMessage = trimmedAuthError || null;
		}
	}

	if (sessionCookie && backendBase) {
		const cookieHeader = event.request.headers.get('cookie') ?? '';
		const resolved = await resolveServerSessionDetailed(
			cookieHeader,
			backendBase,
			globalThis.fetch
		);
		event.locals.session = resolved.session;

		if (resolved.expiredNotice) {
			event.cookies.delete(cookieName, { path: '/' });
			event.locals.hasSessionCookie = false;
			if (event.url.pathname !== '/login') {
				event.cookies.set(EXPIRED_NOTICE_COOKIE, JSON.stringify(resolved.expiredNotice), {
					path: '/',
					httpOnly: true,
					sameSite: 'lax',
					maxAge: 60,
					secure: event.url.protocol === 'https:'
				});
				redirect(303, '/login');
			}
			event.locals.sessionExpiredNotice = resolved.expiredNotice;
		} else if (resolved.authErrorMessage) {
			event.cookies.delete(cookieName, { path: '/' });
			event.locals.hasSessionCookie = false;
			if (event.url.pathname !== '/login') {
				event.cookies.set(AUTH_ERROR_NOTICE_COOKIE, resolved.authErrorMessage, {
					path: '/',
					httpOnly: true,
					sameSite: 'lax',
					maxAge: 60,
					secure: event.url.protocol === 'https:'
				});
				redirect(303, '/login');
			}
			event.locals.authErrorMessage = resolved.authErrorMessage;
		}
	}

	const { pathname } = event.url;
	const isProtectedRoute = pathname === '/' || pathname.startsWith('/tes/');
	const crossOriginDirectApi = isCrossOriginDirectApi(API_BASE_URL, event.url.origin);

	if (
		!event.locals.session &&
		!event.locals.hasSessionCookie &&
		!crossOriginDirectApi &&
		isProtectedRoute
	) {
		redirect(303, '/panduan');
	}

	if (event.locals.session) {
		if (pathname === '/panduan' || pathname === '/login') {
			redirect(303, '/');
		}
		if (pathname.startsWith('/tes/')) {
			if (event.locals.session.submission || event.locals.session.hasSchedule === false) {
				redirect(303, '/');
			}
			const slug = pathname.slice('/tes/'.length).split('/')[0];
			if (
				VALID_TEST_IDS.has(slug as TestId) &&
				!event.locals.session.participantConfig.tests.some((t) => t.id === slug)
			) {
				redirect(303, '/');
			}
		}
	}

	const response = await resolve(event);
	return applySecurityHeaders(response);
};

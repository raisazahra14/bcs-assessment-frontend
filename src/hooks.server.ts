import { env } from '$env/dynamic/private';
import { redirect, type Handle } from '@sveltejs/kit';
import { API_BASE_URL, USE_MOCK_API } from '$lib/config/env';
import { VALID_TEST_IDS } from '$lib/config/testCatalog';
import { normalizeParticipantConfig } from '$lib/services/httpAssessmentApi';
import type { ParticipantSessionDto, TestId } from '$lib/types/assessment';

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

async function resolveServerSession(
	cookieHeader: string,
	fetchFn: typeof fetch
): Promise<ParticipantSessionDto | null> {
	const backendBase = (env.BACKEND_API_URL || API_BASE_URL || '').trim().replace(/\/+$/, '');
	if (!backendBase) return null;

	try {
		const res = await fetchFn(`${backendBase}/api/auth/session`, {
			method: 'GET',
			headers: {
				Accept: 'application/json',
				cookie: cookieHeader
			}
		});
		if (!res.ok) return null;
		const payload = (await res.json()) as Partial<ParticipantSessionDto> | null;
		if (!payload || !payload.username || !payload.participantType) return null;

		const normalizedConfig = normalizeParticipantConfig(
			payload.participantConfig,
			payload.participantType
		);
		if (!normalizedConfig) return null;

		return {
			username: payload.username,
			participantType: payload.participantType,
			participantConfig: normalizedConfig,
			progress: payload.progress,
			submission: payload.submission,
			serverNow: payload.serverNow
		};
	} catch {
		return null;
	}
}

export const handle: Handle = async ({ event, resolve }) => {
	if (USE_MOCK_API) {
		event.locals.session = null;
		event.locals.hasSessionCookie = false;
		const response = await resolve(event);
		return applySecurityHeaders(response);
	}

	const cookieName = (env.SESSION_COOKIE_NAME || 'bcs_session').trim();
	const sessionCookie = event.cookies.get(cookieName);
	event.locals.hasSessionCookie = Boolean(sessionCookie);
	event.locals.session = null;

	if (sessionCookie) {
		const cookieHeader = event.request.headers.get('cookie') ?? '';
		event.locals.session = await resolveServerSession(cookieHeader, event.fetch);
	}

	const { pathname } = event.url;
	const isProtectedRoute = pathname === '/' || pathname.startsWith('/tes/');

	if (!event.locals.session && !event.locals.hasSessionCookie && isProtectedRoute) {
		redirect(303, '/panduan');
	}

	if (event.locals.session) {
		if (pathname === '/panduan' || pathname === '/login') {
			redirect(303, '/');
		}
		if (pathname.startsWith('/tes/')) {
			if (event.locals.session.submission) {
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

import { normalizeParticipantConfig } from '$lib/services/httpAssessmentApi';
import type { ParticipantSessionDto } from '$lib/types/assessment';

export interface ServerSessionExpiredPayload {
	message: string;
	locked: boolean;
	remainingSessions: number;
	expiredAt: string;
}

export interface ServerSessionResolution {
	session: ParticipantSessionDto | null;
	expiredNotice: ServerSessionExpiredPayload | null;
	authErrorMessage?: string;
}

function parseInactiveAccountMessage(raw: unknown): string | null {
	if (!raw || typeof raw !== 'object') return null;
	const record = raw as Record<string, unknown>;
	if (record.code !== 'ACCOUNT_INACTIVE') return null;
	const message =
		typeof record.message === 'string' && record.message.trim()
			? record.message.trim()
			: 'Akun Anda sedang tidak aktif. Silakan hubungi Tim HR.';
	return message;
}

function parseExpiredNotice(raw: unknown): ServerSessionExpiredPayload | null {
	if (!raw || typeof raw !== 'object') return null;
	const record = raw as Record<string, unknown>;
	if (record.code !== 'SESSION_EXPIRED') return null;

	const details =
		record.details && typeof record.details === 'object'
			? (record.details as Record<string, unknown>)
			: undefined;

	const message =
		(typeof details?.message === 'string' && details.message.trim()) ||
		(typeof record.message === 'string' && record.message.trim()) ||
		'Batas waktu sesi 2 jam telah habis. Seluruh progres tes telah di-reset.';

	return {
		message,
		locked: Boolean(details?.locked),
		remainingSessions:
			typeof details?.remainingSessions === 'number' ? details.remainingSessions : 0,
		expiredAt:
			typeof details?.expiredAt === 'string' ? details.expiredAt : new Date().toISOString()
	};
}

export async function resolveServerSessionDetailed(
	cookieHeader: string,
	backendBase: string,
	fetchFn: typeof fetch = globalThis.fetch,
	timeoutMs = 10_000
): Promise<ServerSessionResolution> {
	if (!backendBase) return { session: null, expiredNotice: null };

	const controller = timeoutMs > 0 ? new AbortController() : null;
	const timer =
		controller !== null ? setTimeout(() => controller.abort(), timeoutMs) : null;

	try {
		const res = await fetchFn(`${backendBase}/api/auth/session`, {
			method: 'GET',
			headers: {
				Accept: 'application/json',
				cookie: cookieHeader
			},
			signal: controller?.signal
		});

		if (res.status === 401) {
			try {
				const errBody = (await res.json()) as unknown;
				const expiredNotice = parseExpiredNotice(errBody);
				if (expiredNotice) {
					return { session: null, expiredNotice };
				}
				const authErrorMessage = parseInactiveAccountMessage(errBody);
				if (authErrorMessage) {
					return { session: null, expiredNotice: null, authErrorMessage };
				}
				return { session: null, expiredNotice: null };
			} catch {
				return { session: null, expiredNotice: null };
			}
		}

		if (!res.ok) return { session: null, expiredNotice: null };

		const payload = (await res.json()) as Partial<ParticipantSessionDto> | null;
		if (!payload || !payload.username || !payload.participantType) {
			return { session: null, expiredNotice: null };
		}

		const normalizedConfig = normalizeParticipantConfig(
			payload.participantConfig,
			payload.participantType
		);
		if (!normalizedConfig) return { session: null, expiredNotice: null };

		return {
			session: {
				username: payload.username,
				participantType: payload.participantType,
				hasSchedule: payload.hasSchedule,
				scheduleMessage: payload.scheduleMessage,
				participantConfig: normalizedConfig,
				progress: payload.progress,
				submission: payload.submission,
				serverNow: payload.serverNow,
				sessionExpiresAt: payload.sessionExpiresAt
			},
			expiredNotice: null
		};
	} catch {
		return { session: null, expiredNotice: null };
	} finally {
		if (timer !== null) clearTimeout(timer);
	}
}

export async function resolveServerSession(
	cookieHeader: string,
	backendBase: string,
	fetchFn: typeof fetch = globalThis.fetch,
	timeoutMs = 10_000
): Promise<ParticipantSessionDto | null> {
	const resolved = await resolveServerSessionDetailed(
		cookieHeader,
		backendBase,
		fetchFn,
		timeoutMs
	);
	return resolved.session;
}

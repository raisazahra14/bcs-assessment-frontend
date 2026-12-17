import { normalizeParticipantConfig } from '$lib/services/httpAssessmentApi';
import type { ParticipantSessionDto } from '$lib/types/assessment';

export async function resolveServerSession(
	cookieHeader: string,
	backendBase: string,
	fetchFn: typeof fetch = globalThis.fetch,
	timeoutMs = 10_000
): Promise<ParticipantSessionDto | null> {
	if (!backendBase) return null;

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
			serverNow: payload.serverNow,
			sessionExpiresAt: payload.sessionExpiresAt
		};
	} catch {
		return null;
	} finally {
		if (timer !== null) clearTimeout(timer);
	}
}

import type { ServerSessionExpiredPayload } from '$lib/server/serverSession';
import type { ParticipantSessionDto } from '$lib/types/assessment';

declare global {
	const __BCS_USE_MOCK_API__: boolean;
	const __BCS_ENABLE_DEV_HELPERS__: boolean;

	namespace App {
		// interface Error {}
		interface Locals {
			session: ParticipantSessionDto | null;
			hasSessionCookie: boolean;
			sessionExpiredNotice?: ServerSessionExpiredPayload | null;
			authErrorMessage?: string | null;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};

import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	return {
		serverSession: locals.session,
		serverSessionExpiredNotice: locals.sessionExpiredNotice ?? null,
		serverAuthErrorMessage: locals.authErrorMessage ?? null
	};
};

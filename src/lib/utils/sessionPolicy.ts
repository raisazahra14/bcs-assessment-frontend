import type { ParticipantType } from '$lib/types/assessment';

export const SESSION_DURATION_SECONDS = 2 * 60 * 60; // 2 jam penuh sejak login

export const MAX_SESSIONS_BY_PARTICIPANT: Record<ParticipantType, number> = {
	karyawan: 3,
	'kandidat-karyawan': 1,
	'kandidat-magang': 1
};

export interface AccountSessionQuotaRecord {
	participantType: ParticipantType;
	usedSessions: number;
	expiredCount: number;
	locked: boolean;
	lastExpiredAt?: string;
}

export function normalizeSessionAccountKey(username: string): string {
	return username.trim().toLowerCase();
}

export function getMaxSessionsForParticipant(type: ParticipantType): number {
	return MAX_SESSIONS_BY_PARTICIPANT[type] ?? 1;
}

export function getRemainingSessions(
	record: AccountSessionQuotaRecord | undefined,
	type: ParticipantType
): number {
	const max = getMaxSessionsForParticipant(type);
	if (!record) return max;
	if (record.locked) return 0;
	return Math.max(0, max - record.usedSessions);
}

export function canStartNewSession(
	record: AccountSessionQuotaRecord | undefined,
	type: ParticipantType
): boolean {
	if (!record) return true;
	if (record.locked) return false;
	return record.expiredCount < getMaxSessionsForParticipant(type);
}

export function recordSessionStart(
	prev: AccountSessionQuotaRecord | undefined,
	type: ParticipantType
): AccountSessionQuotaRecord {
	const max = getMaxSessionsForParticipant(type);
	const expiredCount = prev?.expiredCount ?? 0;
	const usedSessions = Math.min(max, expiredCount + 1);
	return {
		participantType: type,
		usedSessions,
		expiredCount,
		locked: prev?.locked ?? false,
		lastExpiredAt: prev?.lastExpiredAt
	};
}

export function recordSessionExpiration(
	prev: AccountSessionQuotaRecord | undefined,
	type: ParticipantType,
	nowIso: string
): AccountSessionQuotaRecord {
	const max = getMaxSessionsForParticipant(type);
	const usedSessions = Math.max(1, prev?.usedSessions ?? 1);
	const expiredCount = (prev?.expiredCount ?? 0) + 1;
	const locked = usedSessions >= max;
	return {
		participantType: type,
		usedSessions,
		expiredCount,
		locked,
		lastExpiredAt: nowIso
	};
}

export function buildSessionExpiredNotice(
	type: ParticipantType,
	record: AccountSessionQuotaRecord
): string {
	const remaining = getRemainingSessions(record, type);
	if (type === 'karyawan' && !record.locked && remaining > 0) {
		return `Batas waktu sesi 2 jam telah habis. Seluruh progres tes Anda di-reset dari awal. Anda masih memiliki ${remaining} kali kesempatan login ulang lagi (maksimal 3 sesi total).`;
	}
	if (type === 'karyawan') {
		return 'Batas waktu sesi 2 jam telah habis dan seluruh 3 kesempatan sesi untuk akun karyawan ini sudah digunakan. Akun Anda kini terkunci. Silakan hubungi tim asesmen untuk tindak lanjut.';
	}
	return 'Batas waktu sesi 2 jam telah habis. Seluruh progres tes telah di-reset dan akun kandidat Anda kini terkunci (tidak dapat login ulang). Silakan hubungi tim asesmen apabila membutuhkan bantuan.';
}

export function buildSessionLockedLoginError(type: ParticipantType): string {
	if (type === 'karyawan') {
		return 'Kesempatan login untuk akun karyawan ini sudah habis (maksimal 3 sesi telah digunakan setelah batas 2 jam berakhir). Silakan hubungi tim asesmen.';
	}
	return 'Sesi 2 jam untuk akun kandidat ini telah berakhir dan akun terkunci (tidak dapat login ulang). Silakan hubungi tim asesmen.';
}

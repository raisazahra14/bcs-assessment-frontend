import { browser } from '$app/environment';
import { USE_MOCK_API } from '$lib/config/env';
import { ALL_TEST_CATALOG, resolveTestModules } from '$lib/config/testCatalog';
import {
	clearAllExamAutosaves,
	computeClockOffsetMs,
	getScopedAutosaveKey,
	getSyncedNow,
	resolveAuthoritativeDeadline
} from '$lib/utils/exam';
import {
	SESSION_DURATION_SECONDS,
	buildSessionExpiredNotice,
	buildSessionLockedLoginError,
	canStartNewSession,
	getRemainingSessions,
	normalizeSessionAccountKey,
	recordSessionExpiration,
	recordSessionStart,
	type AccountSessionQuotaRecord
} from '$lib/utils/sessionPolicy';
import type {
	LoginResponse,
	ParticipantConfig,
	ParticipantProfileField,
	ParticipantSessionDto,
	ParticipantType,
	ServerSessionExpiredDetails,
	SessionExpiredNotice,
	SubmissionRecord,
	TestId,
	TestProgressRecord
} from '$lib/types/assessment';

const STORAGE_KEY = 'bcs_assessment_v2';
const SESSION_KEY = 'bcs_assessment_session_v1';

const EMPTY_PARTICIPANT_CONFIG: ParticipantConfig = {
	type: 'kandidat-magang',
	label: 'Peserta Asesmen',
	shortLabel: 'Peserta',
	code: '-',
	roleDescription: 'Sesi Asesmen PT Buana Centra Swakarsa',
	fields: [],
	tests: []
};

interface SessionState {
	isLoggedIn: boolean;
	username: string;
	hasAgreedGuidelines: boolean;
	participantType?: ParticipantType;
	hasSchedule?: boolean;
	scheduleMessage?: string | null;
	sessionConfig?: ParticipantConfig | null;
	sessionExpiresAt?: number | null;
	sessionExpiredNotice?: SessionExpiredNotice | null;
	authErrorNotice?: string | null;
}

interface PersistedState {
	participantType: ParticipantType;
	profileOverrides: Record<ParticipantType, Record<string, string>>;
	progressByParticipant: Record<ParticipantType, Partial<Record<TestId, TestProgressRecord>>>;
	submittedByParticipant: Partial<Record<ParticipantType, SubmissionRecord>>;
	sessionQuotasByAccount?: Record<string, AccountSessionQuotaRecord>;
}

function createInitialPersistedState(): PersistedState {
	return {
		participantType: 'kandidat-magang',
		profileOverrides: {
			karyawan: {},
			'kandidat-karyawan': {},
			'kandidat-magang': {}
		},
		progressByParticipant: {
			karyawan: {},
			'kandidat-karyawan': {},
			'kandidat-magang': {}
		},
		submittedByParticipant: {},
		sessionQuotasByAccount: {}
	};
}

function isValidParticipantType(val: unknown): val is ParticipantType {
	return val === 'karyawan' || val === 'kandidat-karyawan' || val === 'kandidat-magang';
}

function isValidParticipantConfig(val: unknown): val is ParticipantConfig {
	if (!val || typeof val !== 'object') return false;
	const cfg = val as Partial<ParticipantConfig>;
	return (
		isValidParticipantType(cfg.type) &&
		typeof cfg.label === 'string' &&
		Array.isArray(cfg.fields) &&
		Array.isArray(cfg.tests)
	);
}

class AssessmentStore {
	isLoggedIn = $state(false);
	username = $state('');
	hasAgreedGuidelines = $state(false);
	participantType = $state<ParticipantType>('kandidat-magang');
	hasSchedule = $state(true);
	scheduleMessage = $state<string | null>(null);
	sessionConfig = $state<ParticipantConfig | null>(null);
	sessionHydrated = $state(false);
	serverClockOffsetMs = $state(0);
	sessionExpiresAt = $state<number | null>(null);
	sessionExpiredNotice = $state<SessionExpiredNotice | null>(null);
	authErrorNotice = $state<string | null>(null);
	sessionQuotasByAccount = $state<Record<string, AccountSessionQuotaRecord>>({});
	profileOverrides = $state<Record<ParticipantType, Record<string, string>>>({
		karyawan: {},
		'kandidat-karyawan': {},
		'kandidat-magang': {}
	});
	progressByParticipant = $state<
		Record<ParticipantType, Partial<Record<TestId, TestProgressRecord>>>
	>({
		karyawan: {},
		'kandidat-karyawan': {},
		'kandidat-magang': {}
	});
	submittedByParticipant = $state<Partial<Record<ParticipantType, SubmissionRecord>>>({});

	constructor() {
		if (browser) {
			try {
				const raw = localStorage.getItem(STORAGE_KEY);
				if (raw) {
					const parsed = JSON.parse(raw) as Partial<PersistedState>;
					if (isValidParticipantType(parsed.participantType)) {
						this.participantType = parsed.participantType;
					}
					if (parsed.profileOverrides) {
						this.profileOverrides = {
							karyawan: parsed.profileOverrides.karyawan ?? {},
							'kandidat-karyawan': parsed.profileOverrides['kandidat-karyawan'] ?? {},
							'kandidat-magang': parsed.profileOverrides['kandidat-magang'] ?? {}
						};
					}
					if (parsed.progressByParticipant) {
						this.progressByParticipant = {
							karyawan: parsed.progressByParticipant.karyawan ?? {},
							'kandidat-karyawan': parsed.progressByParticipant['kandidat-karyawan'] ?? {},
							'kandidat-magang': parsed.progressByParticipant['kandidat-magang'] ?? {}
						};
					}
					if (parsed.submittedByParticipant) {
						this.submittedByParticipant = parsed.submittedByParticipant;
					}
					if (parsed.sessionQuotasByAccount && typeof parsed.sessionQuotasByAccount === 'object') {
						this.sessionQuotasByAccount = parsed.sessionQuotasByAccount;
					}
				}
			} catch {
				// Ignore corrupted localStorage payloads
			}

			try {
				const rawSession = sessionStorage.getItem(SESSION_KEY);
				if (rawSession) {
					const parsedSession = JSON.parse(rawSession) as Partial<SessionState>;
					if (typeof parsedSession.isLoggedIn === 'boolean') {
						this.isLoggedIn = parsedSession.isLoggedIn;
					}
					if (typeof parsedSession.username === 'string') {
						this.username = parsedSession.username;
					}
					if (typeof parsedSession.hasAgreedGuidelines === 'boolean') {
						this.hasAgreedGuidelines = parsedSession.hasAgreedGuidelines;
					}
					if (isValidParticipantType(parsedSession.participantType)) {
						this.participantType = parsedSession.participantType;
					}
					if (typeof parsedSession.hasSchedule === 'boolean') {
						this.hasSchedule = parsedSession.hasSchedule;
					}
					if (
						typeof parsedSession.scheduleMessage === 'string' ||
						parsedSession.scheduleMessage === null
					) {
						this.scheduleMessage = parsedSession.scheduleMessage;
					}
					if (isValidParticipantConfig(parsedSession.sessionConfig)) {
						this.sessionConfig = parsedSession.sessionConfig;
						this.sessionHydrated = true;
					}
					if (
						this.hasSchedule &&
						typeof parsedSession.sessionExpiresAt === 'number' &&
						Number.isFinite(parsedSession.sessionExpiresAt)
					) {
						this.sessionExpiresAt = parsedSession.sessionExpiresAt;
					} else if (!this.hasSchedule) {
						this.sessionExpiresAt = null;
					}
					if (parsedSession.sessionExpiredNotice && typeof parsedSession.sessionExpiredNotice === 'object') {
						this.sessionExpiredNotice = parsedSession.sessionExpiredNotice;
					}
					if (
						typeof parsedSession.authErrorNotice === 'string' ||
						parsedSession.authErrorNotice === null
					) {
						this.authErrorNotice = parsedSession.authErrorNotice;
					}
				}
			} catch {
				// Ignore corrupted sessionStorage payloads
			}
		}
	}

	private persistSession() {
		if (!browser) return;
		try {
			const sessionPayload: SessionState = {
				isLoggedIn: this.isLoggedIn,
				username: this.username,
				hasAgreedGuidelines: this.hasAgreedGuidelines,
				participantType: this.participantType,
				hasSchedule: this.hasSchedule,
				scheduleMessage: this.scheduleMessage,
				sessionConfig: this.sessionConfig,
				sessionExpiresAt: this.sessionExpiresAt,
				sessionExpiredNotice: this.sessionExpiredNotice,
				authErrorNotice: this.authErrorNotice
			};
			sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionPayload));
		} catch {
			// Ignore quota errors
		}
	}

	private persistLocal() {
		if (!browser) return;
		try {
			const payload: PersistedState = {
				participantType: this.participantType,
				profileOverrides: this.profileOverrides,
				progressByParticipant: this.progressByParticipant,
				submittedByParticipant: this.submittedByParticipant,
				sessionQuotasByAccount: this.sessionQuotasByAccount
			};
			localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
		} catch {
			// Ignore quota errors
		}
	}

	private persist() {
		this.persistSession();
		this.persistLocal();
	}

	private mergeRemoteProgress(
		type: ParticipantType,
		remoteProgress?: Partial<Record<TestId, TestProgressRecord>>,
		remoteSubmission?: SubmissionRecord | null
	) {
		if (!USE_MOCK_API) {
			if (remoteProgress !== undefined) {
				this.progressByParticipant = {
					...this.progressByParticipant,
					[type]: { ...remoteProgress }
				};
			}
			if (remoteSubmission !== undefined) {
				if (remoteSubmission === null) {
					const nextSubmitted = { ...this.submittedByParticipant };
					delete nextSubmitted[type];
					this.submittedByParticipant = nextSubmitted;
				} else {
					this.submittedByParticipant = {
						...this.submittedByParticipant,
						[type]: remoteSubmission
					};
				}
			}
			return;
		}

		if (remoteProgress) {
			this.progressByParticipant = {
				...this.progressByParticipant,
				[type]: {
					...(this.progressByParticipant[type] ?? {}),
					...remoteProgress
				}
			};
		}
		if (remoteSubmission) {
			this.submittedByParticipant = {
				...this.submittedByParticipant,
				[type]: remoteSubmission
			};
		}
	}

	syncServerClock(serverNowIso?: string | null) {
		const offset = computeClockOffsetMs(serverNowIso);
		if (offset !== null) {
			this.serverClockOffsetMs = offset;
		}
	}

	getAuthoritativeNow(): number {
		return getSyncedNow(this.serverClockOffsetMs);
	}

	hydrateSession(session: ParticipantSessionDto) {
		const hasSchedule = session.hasSchedule !== false;
		this.isLoggedIn = true;
		this.hasAgreedGuidelines = true;
		this.username = session.username;
		this.participantType = session.participantType;
		this.hasSchedule = hasSchedule;
		this.scheduleMessage = hasSchedule
			? null
			: session.scheduleMessage?.trim() || 'Anda tidak memiliki jadwal assessment/psikolog.';
		this.sessionConfig = session.participantConfig;
		this.sessionHydrated = true;
		this.syncServerClock(session.serverNow);
		this.mergeRemoteProgress(session.participantType, session.progress, session.submission);
		const accountKey = normalizeSessionAccountKey(session.username);
		if (hasSchedule && accountKey && !this.sessionQuotasByAccount[accountKey]) {
			this.sessionQuotasByAccount = {
				...this.sessionQuotasByAccount,
				[accountKey]: recordSessionStart(undefined, session.participantType)
			};
		}
		if (!hasSchedule || this.submittedByParticipant[session.participantType]) {
			this.sessionExpiresAt = null;
		} else {
			this.sessionExpiresAt = resolveAuthoritativeDeadline({
				expiresAt: session.sessionExpiresAt,
				durationSeconds: SESSION_DURATION_SECONDS,
				clockOffsetMs: this.serverClockOffsetMs,
				existingDeadline: this.sessionExpiresAt
			});
		}
		this.sessionExpiredNotice = null;
		this.authErrorNotice = null;
		this.persist();
	}

	hydrateFromLogin(res: LoginResponse) {
		const hasSchedule = res.hasSchedule !== false;
		this.isLoggedIn = true;
		this.hasAgreedGuidelines = true;
		this.username = res.username.trim();
		this.participantType = res.participantType;
		this.hasSchedule = hasSchedule;
		this.scheduleMessage = hasSchedule
			? null
			: res.scheduleMessage?.trim() || 'Anda tidak memiliki jadwal assessment/psikolog.';
		if (res.participantConfig) {
			this.sessionConfig = res.participantConfig;
		} else if (res.assignedTestIds && res.assignedTestIds.length > 0) {
			this.sessionConfig = {
				...EMPTY_PARTICIPANT_CONFIG,
				type: res.participantType,
				tests: resolveTestModules(res.assignedTestIds)
			};
		}
		this.sessionHydrated = true;
		this.syncServerClock(res.serverNow);
		if (!USE_MOCK_API) {
			this.profileOverrides = {
				...this.profileOverrides,
				[res.participantType]: {}
			};
			if (browser && Object.keys(res.progress ?? {}).length === 0 && !res.submission) {
				clearAllExamAutosaves();
			}
		}
		this.mergeRemoteProgress(res.participantType, res.progress, res.submission);
		const accountKey = normalizeSessionAccountKey(this.username);
		if (hasSchedule && accountKey) {
			this.sessionQuotasByAccount = {
				...this.sessionQuotasByAccount,
				[accountKey]: recordSessionStart(this.sessionQuotasByAccount[accountKey], res.participantType)
			};
		}
		if (!hasSchedule || this.submittedByParticipant[res.participantType]) {
			this.sessionExpiresAt = null;
		} else {
			this.sessionExpiresAt = resolveAuthoritativeDeadline({
				expiresAt: res.sessionExpiresAt,
				durationSeconds: SESSION_DURATION_SECONDS,
				clockOffsetMs: this.serverClockOffsetMs
			});
		}
		this.sessionExpiredNotice = null;
		this.authErrorNotice = null;
		this.persist();
	}

	checkAccountCanLogin(
		username: string,
		type?: ParticipantType
	): { allowed: boolean; message?: string } {
		if (!USE_MOCK_API) return { allowed: true };
		const accountKey = normalizeSessionAccountKey(username);
		if (!accountKey) return { allowed: true };
		const record = this.sessionQuotasByAccount[accountKey];
		if (!record) return { allowed: true };
		const resolvedType = type ?? record.participantType;
		if (!canStartNewSession(record, resolvedType)) {
			return {
				allowed: false,
				message: buildSessionLockedLoginError(resolvedType)
			};
		}
		return { allowed: true };
	}

	expireActiveSession(serverOverride?: {
		message?: string;
		details?: unknown;
	}): SessionExpiredNotice | null {
		if (!this.isLoggedIn || (!this.hasSchedule && !serverOverride)) return null;
		const expiredType = this.participantType;
		if (this.submittedByParticipant[expiredType]) return null;

		const expiredUser = this.username;
		const nowIso = new Date(this.getAuthoritativeNow()).toISOString();
		const accountKey = normalizeSessionAccountKey(expiredUser);

		// Reset penuh progres tes & autosave lokal untuk peserta ini
		this.progressByParticipant = {
			...this.progressByParticipant,
			[expiredType]: {}
		};
		if (browser) {
			clearAllExamAutosaves();
		}

		const updatedRecord = recordSessionExpiration(
			accountKey ? this.sessionQuotasByAccount[accountKey] : undefined,
			expiredType,
			nowIso
		);
		if (accountKey) {
			this.sessionQuotasByAccount = {
				...this.sessionQuotasByAccount,
				[accountKey]: updatedRecord
			};
		}

		const details =
			serverOverride?.details && typeof serverOverride.details === 'object'
				? (serverOverride.details as ServerSessionExpiredDetails)
				: undefined;

		const notice: SessionExpiredNotice = {
			username: expiredUser,
			participantType: expiredType,
			message:
				details?.message ||
				serverOverride?.message ||
				buildSessionExpiredNotice(expiredType, updatedRecord),
			locked: typeof details?.locked === 'boolean' ? details.locked : updatedRecord.locked,
			remainingSessions:
				typeof details?.remainingSessions === 'number'
					? details.remainingSessions
					: getRemainingSessions(updatedRecord, expiredType),
			expiredAt: typeof details?.expiredAt === 'string' ? details.expiredAt : nowIso
		};

		this.isLoggedIn = false;
		this.hasAgreedGuidelines = true;
		this.username = '';
		this.hasSchedule = true;
		this.scheduleMessage = null;
		this.sessionConfig = null;
		this.sessionHydrated = false;
		this.sessionExpiresAt = null;
		this.serverClockOffsetMs = 0;
		this.sessionExpiredNotice = notice;
		this.authErrorNotice = null;
		this.persist();
		return notice;
	}

	applyServerSessionExpiredNotice(payload: {
		message: string;
		locked: boolean;
		remainingSessions: number;
		expiredAt: string;
	}) {
		const previousType = this.participantType;
		const previousUser = this.username;

		this.progressByParticipant = {
			...this.progressByParticipant,
			[previousType]: {}
		};
		if (browser) {
			clearAllExamAutosaves();
		}

		this.isLoggedIn = false;
		this.hasAgreedGuidelines = true;
		this.username = '';
		this.hasSchedule = true;
		this.scheduleMessage = null;
		this.sessionConfig = null;
		this.sessionHydrated = false;
		this.sessionExpiresAt = null;
		this.serverClockOffsetMs = 0;
		this.sessionExpiredNotice = {
			username: previousUser,
			participantType: previousType,
			message: payload.message,
			locked: payload.locked,
			remainingSessions: payload.remainingSessions,
			expiredAt: payload.expiredAt
		};
		this.authErrorNotice = null;
		this.persist();
	}

	markNoAssessmentSchedule(message?: string) {
		if (!this.isLoggedIn) return;
		this.hasSchedule = false;
		this.scheduleMessage = message?.trim() || 'Anda tidak memiliki jadwal assessment/psikolog.';
		this.sessionExpiresAt = null;
		if (this.sessionConfig) {
			this.sessionConfig = {
				...this.sessionConfig,
				tests: []
			};
		}
		this.persist();
	}

	applyAuthErrorNotice(message: string) {
		this.isLoggedIn = false;
		this.hasAgreedGuidelines = true;
		this.username = '';
		this.hasSchedule = true;
		this.scheduleMessage = null;
		this.sessionConfig = null;
		this.sessionHydrated = false;
		this.sessionExpiresAt = null;
		this.serverClockOffsetMs = 0;
		this.sessionExpiredNotice = null;
		this.authErrorNotice = message.trim() || 'Akun Anda sedang tidak aktif.';
		this.persist();
	}

	clearAuthErrorNotice() {
		if (!this.authErrorNotice) return;
		this.authErrorNotice = null;
		this.persistSession();
	}

	clearSessionExpiredNotice() {
		if (!this.sessionExpiredNotice) return;
		this.sessionExpiredNotice = null;
		this.persistSession();
	}

	clearSession(options?: { keepGuidelines?: boolean }) {
		const keepGuidelines = options?.keepGuidelines === true;
		this.isLoggedIn = false;
		this.hasAgreedGuidelines = keepGuidelines;
		this.username = '';
		this.hasSchedule = true;
		this.scheduleMessage = null;
		this.sessionConfig = null;
		this.sessionHydrated = false;
		this.sessionExpiresAt = null;
		this.serverClockOffsetMs = 0;
		this.authErrorNotice = null;
		if (keepGuidelines) {
			this.persistSession();
		} else if (browser) {
			try {
				sessionStorage.removeItem(SESSION_KEY);
			} catch {
				// Ignore storage access errors
			}
		}
		this.persistLocal();
	}

	get activeConfig(): ParticipantConfig {
		return this.sessionConfig ?? EMPTY_PARTICIPANT_CONFIG;
	}

	get candidateName(): string {
		return this.getCandidateName(this.participantType);
	}

	get candidateCode(): string {
		return this.activeConfig.code;
	}

	get activeSubmission(): SubmissionRecord | undefined {
		return this.submittedByParticipant[this.participantType];
	}

	get isSubmitted(): boolean {
		return Boolean(this.activeSubmission);
	}

	isSubmittedFor(type: ParticipantType = this.participantType): boolean {
		return Boolean(this.submittedByParticipant[type]);
	}

	getCandidateName(type: ParticipantType = this.participantType): string {
		const fields = this.getProfileFields(type);
		const nameField = fields.find((f) => f.label === 'Nama' || f.label === 'Nama Lengkap');
		return nameField?.value || this.username || 'Peserta BCS';
	}

	getProfileFields(type: ParticipantType = this.participantType): ParticipantProfileField[] {
		const base =
			this.sessionConfig && this.sessionConfig.type === type ? this.sessionConfig.fields : [];
		const overrides = this.profileOverrides[type] ?? {};
		return base.map((field) => ({
			...field,
			value: field.readonly ? field.value : (overrides[field.label] ?? field.value)
		}));
	}

	updateProfileField(type: ParticipantType, label: string, value: string) {
		if (!this.hasSchedule || this.submittedByParticipant[type]) return;
		const baseField =
			this.sessionConfig && this.sessionConfig.type === type
				? this.sessionConfig.fields.find((f) => f.label === label)
				: undefined;
		if (baseField?.readonly) return;
		this.profileOverrides = {
			...this.profileOverrides,
			[type]: {
				...(this.profileOverrides[type] ?? {}),
				[label]: value
			}
		};
		this.persist();
	}

	setParticipantType(type: ParticipantType) {
		this.participantType = type;
		this.persist();
	}

	logout() {
		if (!USE_MOCK_API) {
			const type = this.participantType;
			this.progressByParticipant = {
				...this.progressByParticipant,
				[type]: {}
			};
			const nextSubmitted = { ...this.submittedByParticipant };
			delete nextSubmitted[type];
			this.submittedByParticipant = nextSubmitted;
			this.profileOverrides = {
				...this.profileOverrides,
				[type]: {}
			};
			const accountKey = normalizeSessionAccountKey(this.username);
			if (accountKey && this.sessionQuotasByAccount[accountKey]) {
				const nextQuotas = { ...this.sessionQuotasByAccount };
				delete nextQuotas[accountKey];
				this.sessionQuotasByAccount = nextQuotas;
			}
		}
		this.clearSession();
		if (browser) {
			clearAllExamAutosaves();
		}
	}

	getAutosaveKey(testId: TestId): string {
		return getScopedAutosaveKey(`bcs_${testId}_autosave`, this.participantType, this.username);
	}

	isTestAssigned(testId: TestId, type: ParticipantType = this.participantType): boolean {
		if (!this.hasSchedule) return false;
		const tests =
			this.sessionConfig && this.sessionConfig.type === type ? this.sessionConfig.tests : [];
		return tests.some((t) => t.id === testId);
	}

	validateProfile(type: ParticipantType = this.participantType): Record<string, string> {
		const errors: Record<string, string> = {};
		const fields = this.getProfileFields(type);
		for (const field of fields) {
			if (field.readonly) continue;
			const val = field.value.trim();
			if ((field.label === 'Nama' || field.label === 'Nama Lengkap') && val.length < 2) {
				errors[field.label] = 'Nama wajib diisi (minimal 2 karakter).';
			} else if (field.type === 'email' || field.label === 'Email' || field.label === 'Email Aktif') {
				if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
					errors[field.label] = 'Format email tidak valid.';
				}
			} else if (
				field.type === 'tel' ||
				field.label === 'No. HP/WhatsApp' ||
				field.label === 'No. WhatsApp'
			) {
				const digits = val.replace(/\D/g, '');
				if (digits.length < 9) {
					errors[field.label] = 'Nomor HP/WhatsApp minimal 9 digit angka.';
				}
			} else if (!val) {
				errors[field.label] = `${field.label} tidak boleh kosong.`;
			}
		}
		return errors;
	}

	agreeGuidelines() {
		this.hasAgreedGuidelines = true;
		this.persist();
	}

	getTestProgress(testId: TestId, type: ParticipantType = this.participantType): TestProgressRecord {
		const existing = this.progressByParticipant[type]?.[testId];
		if (existing) return existing;
		const meta = ALL_TEST_CATALOG[testId];
		return {
			status: 'not_started',
			answeredCount: 0,
			totalCount: meta?.totalItems ?? 0
		};
	}

	isTestCompleted(testId: TestId, type: ParticipantType = this.participantType): boolean {
		return this.getTestProgress(testId, type).status === 'completed';
	}

	setTestProgress(
		testId: TestId,
		record: Partial<TestProgressRecord>,
		type: ParticipantType = this.participantType
	) {
		if (this.submittedByParticipant[type] || this.isTestCompleted(testId, type)) return;
		const current = this.getTestProgress(testId, type);
		const updated: TestProgressRecord = {
			...current,
			...record,
			updatedAt: new Date().toISOString()
		};
		this.progressByParticipant = {
			...this.progressByParticipant,
			[type]: {
				...(this.progressByParticipant[type] ?? {}),
				[testId]: updated
			}
		};
		this.persist();
	}

	completeTest(
		testId: TestId,
		answeredCount: number,
		totalCount: number,
		summary?: string,
		type: ParticipantType = this.participantType,
		answers?: Record<string, unknown>
	) {
		if (this.submittedByParticipant[type] || this.isTestCompleted(testId, type)) return;
		const now = new Date().toISOString();
		this.setTestProgress(
			testId,
			{
				status: 'completed',
				answeredCount,
				totalCount,
				completedAt: now,
				summary,
				answers
			},
			type
		);
	}

	getCompletedCount(type: ParticipantType = this.participantType): number {
		const tests =
			this.sessionConfig && this.sessionConfig.type === type ? this.sessionConfig.tests : [];
		return tests.filter((t) => this.getTestProgress(t.id, type).status === 'completed').length;
	}

	submitAssessment(
		type: ParticipantType = this.participantType,
		prebuiltRecord?: SubmissionRecord
	): SubmissionRecord | null {
		const existing = this.submittedByParticipant[type];
		if (existing) return existing;
		const config =
			this.sessionConfig && this.sessionConfig.type === type
				? this.sessionConfig
				: this.activeConfig;
		if (config.tests.length === 0 || this.getCompletedCount(type) < config.tests.length) {
			return null;
		}
		const year = new Date().getFullYear();
		let receiptRandom = Math.floor(1000 + Math.random() * 9000);
		if (
			typeof globalThis.crypto !== 'undefined' &&
			typeof globalThis.crypto.getRandomValues === 'function'
		) {
			const arr = new Uint32Array(1);
			globalThis.crypto.getRandomValues(arr);
			receiptRandom = 1000 + (arr[0] % 9000);
		}
		const record: SubmissionRecord = prebuiltRecord ?? {
			receiptId: `BCS-ASM-${year}-${receiptRandom}`,
			submittedAt: new Date().toISOString(),
			participantType: type,
			candidateName: this.getCandidateName(type),
			candidateCode: config.code,
			completedTests: config.tests.map((t) => t.id)
		};
		this.submittedByParticipant = {
			...this.submittedByParticipant,
			[type]: record
		};
		this.sessionExpiresAt = null;
		this.persist();
		return record;
	}

	resetDemo() {
		const fresh = createInitialPersistedState();
		this.isLoggedIn = false;
		this.username = '';
		this.hasAgreedGuidelines = false;
		this.hasSchedule = true;
		this.scheduleMessage = null;
		this.sessionConfig = null;
		this.sessionHydrated = false;
		this.sessionExpiresAt = null;
		this.sessionExpiredNotice = null;
		this.authErrorNotice = null;
		this.serverClockOffsetMs = 0;
		this.participantType = fresh.participantType;
		this.profileOverrides = fresh.profileOverrides;
		this.progressByParticipant = fresh.progressByParticipant;
		this.submittedByParticipant = fresh.submittedByParticipant;
		this.sessionQuotasByAccount = {};

		if (browser) {
			try {
				localStorage.removeItem(STORAGE_KEY);
				sessionStorage.removeItem(SESSION_KEY);
			} catch {
				// Ignore storage access errors
			}
			clearAllExamAutosaves();
		}
	}
}

export const assessment = new AssessmentStore();

import { browser } from '$app/environment';
import {
	ALL_TEST_CATALOG,
	PARTICIPANT_CONFIGS,
	resolveParticipantTypeByAccount
} from '$lib/data/participants';
import { clearAllExamAutosaves, getScopedAutosaveKey } from '$lib/utils/exam';
import type {
	ParticipantConfig,
	ParticipantProfileField,
	ParticipantType,
	SubmissionRecord,
	TestId,
	TestProgressRecord
} from '$lib/types/assessment';

const STORAGE_KEY = 'bcs_assessment_v2';
const SESSION_KEY = 'bcs_assessment_session_v1';

interface SessionState {
	isLoggedIn: boolean;
	username: string;
	hasAgreedGuidelines: boolean;
	participantType?: ParticipantType;
}

interface PersistedState {
	participantType: ParticipantType;
	profileOverrides: Record<ParticipantType, Record<string, string>>;
	progressByParticipant: Record<ParticipantType, Partial<Record<TestId, TestProgressRecord>>>;
	submittedByParticipant: Partial<Record<ParticipantType, SubmissionRecord>>;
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
		submittedByParticipant: {}
	};
}

class AssessmentStore {
	isLoggedIn = $state(false);
	username = $state('');
	hasAgreedGuidelines = $state(false);
	participantType = $state<ParticipantType>('kandidat-magang');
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
					if (
						parsed.participantType === 'karyawan' ||
						parsed.participantType === 'kandidat-karyawan' ||
						parsed.participantType === 'kandidat-magang'
					) {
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
					if (
						parsedSession.participantType === 'karyawan' ||
						parsedSession.participantType === 'kandidat-karyawan' ||
						parsedSession.participantType === 'kandidat-magang'
					) {
						this.participantType = parsedSession.participantType;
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
				participantType: this.participantType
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
				submittedByParticipant: this.submittedByParticipant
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

	get activeConfig(): ParticipantConfig {
		return PARTICIPANT_CONFIGS[this.participantType];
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
		const nameField = fields.find((f) => f.label === 'Nama Lengkap');
		return nameField?.value || 'Peserta BCS';
	}

	getProfileFields(type: ParticipantType = this.participantType): ParticipantProfileField[] {
		const base = PARTICIPANT_CONFIGS[type].fields;
		const overrides = this.profileOverrides[type] ?? {};
		return base.map((field) => ({
			...field,
			value: overrides[field.label] ?? field.value
		}));
	}

	updateProfileField(type: ParticipantType, label: string, value: string) {
		if (this.submittedByParticipant[type]) return;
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

	login(usernameInput: string, explicitType?: ParticipantType) {
		this.isLoggedIn = true;
		this.username = usernameInput.trim() || 'nadia.putri@kampus.ac.id';
		this.participantType = explicitType ?? resolveParticipantTypeByAccount(this.username);
		this.persist();
	}

	logout() {
		this.isLoggedIn = false;
		this.hasAgreedGuidelines = false;
		this.username = '';
		if (browser) {
			try {
				sessionStorage.removeItem(SESSION_KEY);
			} catch {
				// Ignore storage access errors
			}
			clearAllExamAutosaves();
		}
		this.persistLocal();
	}

	getAutosaveKey(testId: TestId): string {
		return getScopedAutosaveKey(`bcs_${testId}_autosave`, this.participantType, this.username);
	}

	isTestAssigned(testId: TestId, type: ParticipantType = this.participantType): boolean {
		return PARTICIPANT_CONFIGS[type].tests.some((t) => t.id === testId);
	}

	validateProfile(type: ParticipantType = this.participantType): Record<string, string> {
		const errors: Record<string, string> = {};
		const fields = this.getProfileFields(type);
		for (const field of fields) {
			const val = field.value.trim();
			if (field.label === 'Nama Lengkap' && val.length < 2) {
				errors[field.label] = 'Nama lengkap wajib diisi (minimal 2 karakter).';
			} else if (field.label === 'Email Aktif') {
				if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
					errors[field.label] = 'Format email tidak valid.';
				}
			} else if (field.label === 'No. WhatsApp') {
				const digits = val.replace(/\D/g, '');
				if (digits.length < 9) {
					errors[field.label] = 'Nomor WhatsApp minimal 9 digit angka.';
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
		const tests = PARTICIPANT_CONFIGS[type].tests;
		return tests.filter((t) => this.getTestProgress(t.id, type).status === 'completed').length;
	}

	submitAssessment(
		type: ParticipantType = this.participantType,
		prebuiltRecord?: SubmissionRecord
	): SubmissionRecord | null {
		const existing = this.submittedByParticipant[type];
		if (existing) return existing;
		const config = PARTICIPANT_CONFIGS[type];
		if (this.getCompletedCount(type) < config.tests.length) {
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
		this.persist();
		return record;
	}

	resetDemo() {
		const fresh = createInitialPersistedState();
		this.isLoggedIn = false;
		this.username = '';
		this.hasAgreedGuidelines = false;
		this.participantType = fresh.participantType;
		this.profileOverrides = fresh.profileOverrides;
		this.progressByParticipant = fresh.progressByParticipant;
		this.submittedByParticipant = fresh.submittedByParticipant;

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

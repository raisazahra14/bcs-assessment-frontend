import { browser } from '$app/environment';
import { ALL_TEST_CATALOG, PARTICIPANT_CONFIGS } from '$lib/data/participants';
import type {
	ParticipantConfig,
	ParticipantProfileField,
	ParticipantType,
	SubmissionRecord,
	TestId,
	TestProgressRecord
} from '$lib/types/assessment';

const STORAGE_KEY = 'bcs_assessment_v1';

interface PersistedState {
	isLoggedIn: boolean;
	username: string;
	hasAgreedGuidelines: boolean;
	participantType: ParticipantType;
	profileOverrides: Record<ParticipantType, Record<string, string>>;
	progressByParticipant: Record<ParticipantType, Partial<Record<TestId, TestProgressRecord>>>;
	submittedByParticipant: Partial<Record<ParticipantType, SubmissionRecord>>;
}

function createInitialPersistedState(): PersistedState {
	return {
		isLoggedIn: true,
		username: 'nadia.putri@kampus.ac.id',
		hasAgreedGuidelines: false,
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
	isLoggedIn = $state(true);
	username = $state('nadia.putri@kampus.ac.id');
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
					if (typeof parsed.isLoggedIn === 'boolean') this.isLoggedIn = parsed.isLoggedIn;
					if (typeof parsed.username === 'string') this.username = parsed.username;
					if (typeof parsed.hasAgreedGuidelines === 'boolean') {
						this.hasAgreedGuidelines = parsed.hasAgreedGuidelines;
					}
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
		}
	}

	private persist() {
		if (!browser) return;
		try {
			const payload: PersistedState = {
				isLoggedIn: this.isLoggedIn,
				username: this.username,
				hasAgreedGuidelines: this.hasAgreedGuidelines,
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

	login(usernameInput: string) {
		this.isLoggedIn = true;
		this.username = usernameInput.trim() || 'peserta@bcs-logistics.co.id';
		this.persist();
	}

	logout() {
		this.isLoggedIn = false;
		this.persist();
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

	setTestProgress(
		testId: TestId,
		record: Partial<TestProgressRecord>,
		type: ParticipantType = this.participantType
	) {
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
		type: ParticipantType = this.participantType
	) {
		const now = new Date().toISOString();
		this.setTestProgress(
			testId,
			{
				status: 'completed',
				answeredCount,
				totalCount,
				completedAt: now,
				summary
			},
			type
		);
	}

	getCompletedCount(type: ParticipantType = this.participantType): number {
		const tests = PARTICIPANT_CONFIGS[type].tests;
		return tests.filter((t) => this.getTestProgress(t.id, type).status === 'completed').length;
	}

	submitAssessment(type: ParticipantType = this.participantType): SubmissionRecord {
		const config = PARTICIPANT_CONFIGS[type];
		const receiptRandom = Math.floor(1000 + Math.random() * 9000);
		const record: SubmissionRecord = {
			receiptId: `BCS-ASM-2026-${receiptRandom}`,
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
		this.isLoggedIn = fresh.isLoggedIn;
		this.username = fresh.username;
		this.hasAgreedGuidelines = fresh.hasAgreedGuidelines;
		this.participantType = fresh.participantType;
		this.profileOverrides = fresh.profileOverrides;
		this.progressByParticipant = fresh.progressByParticipant;
		this.submittedByParticipant = fresh.submittedByParticipant;

		if (browser) {
			try {
				localStorage.removeItem(STORAGE_KEY);
				sessionStorage.removeItem('bcs_tiu_autosave');
				sessionStorage.removeItem('bcs_cfit_autosave');
				sessionStorage.removeItem('bcs_kraepelin_autosave');
				sessionStorage.removeItem('bcs_papi_autosave');
				sessionStorage.removeItem('bcs_tbc_autosave');
			} catch {
				// Ignore storage access errors
			}
		}
	}
}

export const assessment = new AssessmentStore();

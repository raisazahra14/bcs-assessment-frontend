import {
	CFIT_SUBTESTS,
	getCfitGuideExample,
	getCfitPracticeItems,
	getCfitQuestionItem
} from '$lib/data/cfit';
import {
	COLS_PER_SESSION,
	KRAEPELIN_COLUMNS,
	PAIRS_PER_COL,
	ROWS_PER_COL,
	SECONDS_PER_COL,
	TOTAL_COLS,
	TOTAL_TEST_SECONDS
} from '$lib/data/kraepelin';
import { PAPI_QUESTIONS } from '$lib/data/papi';
import {
	DEMO_ACCOUNTS,
	PARTICIPANT_CONFIGS,
	resolveParticipantTypeByAccount
} from '$lib/data/participants';
import { TBC_DURATION_SECONDS, TBC_QUESTIONS } from '$lib/data/tbc';
import {
	TIU_DURATION_SECONDS,
	TIU_TOTAL_QUESTIONS,
	getTiuGuideExample,
	getTiuPracticeItems,
	getTiuQuestionItem
} from '$lib/data/tiu';
import { SESSION_DURATION_SECONDS } from '$lib/utils/sessionPolicy';
import type { AssessmentApiClient } from '$lib/services/assessmentApi';
import type {
	CaptchaChallengeDto,
	CfitExampleDto,
	CfitItemDto,
	CfitPracticeItemDto,
	ParticipantConfig,
	ParticipantSessionDto,
	ParticipantType,
	StartTestResponse,
	SubmissionRecord,
	TestId
} from '$lib/types/assessment';

const captchaStore = new Map<string, string>();
let activeMockSession: ParticipantSessionDto | null = null;
const mockTestTimers = new Map<
	TestId,
	{ expiresAt: string | null; subtestExpiresAt?: (string | null)[] }
>();

function randomDigits(length: number): string {
	const min = 10 ** (length - 1);
	const span = 9 * min;
	if (
		typeof globalThis.crypto !== 'undefined' &&
		typeof globalThis.crypto.getRandomValues === 'function'
	) {
		const arr = new Uint32Array(1);
		globalThis.crypto.getRandomValues(arr);
		return String(min + (arr[0] % span));
	}
	return String(Math.floor(min + Math.random() * span));
}

function generateChallengeId(): string {
	if (
		typeof globalThis.crypto !== 'undefined' &&
		typeof globalThis.crypto.randomUUID === 'function'
	) {
		return globalThis.crypto.randomUUID();
	}
	return `mock-${Date.now()}-${randomDigits(4)}`;
}

function renderMockCaptchaSvg(code: string): string {
	const glyphs = code
		.split('')
		.map((ch, idx) => {
			const x = 34 + idx * 30;
			const y = 38 + ((idx % 2 === 0 ? -3 : 4) + (Number(ch) % 3) - 1);
			const rot = ((Number(ch) + idx * 3) % 19) - 9;
			return `<text x="${x}" y="${y}" fill="#4f46e5" font-family="'Source Code Pro', monospace" font-size="23" font-weight="800" text-anchor="middle" transform="rotate(${rot} ${x} ${y})">${ch}</text>`;
		})
		.join('');

	return `<svg viewBox="0 0 220 56" width="220" height="56" xmlns="http://www.w3.org/2000/svg"><path d="M10 18 Q 70 6, 130 22 T 210 16" fill="none" stroke="rgba(99,102,241,0.35)" stroke-width="1.5" /><path d="M12 40 Q 85 50, 150 32 T 208 42" fill="none" stroke="rgba(168,85,247,0.35)" stroke-width="1.5" /><line x1="20" y1="8" x2="200" y2="48" stroke="rgba(148,163,184,0.3)" stroke-width="1" />${glyphs}</svg>`;
}

function cloneParticipantConfig(type: ParticipantType): ParticipantConfig {
	const base = PARTICIPANT_CONFIGS[type];
	return {
		...base,
		fields: base.fields.map((f) => ({
			...f,
			options: f.options ? [...f.options] : undefined
		})),
		tests: base.tests.map((t) => ({ ...t }))
	};
}

/**
 * Mock implementation of `AssessmentApiClient` for local development without a backend.
 */
export const mockAssessmentApi: AssessmentApiClient = {
	async getCaptchaChallenge(): Promise<CaptchaChallengeDto> {
		const code = randomDigits(6);
		const challengeId = generateChallengeId();
		captchaStore.set(challengeId, code);
		if (captchaStore.size > 50) {
			const oldest = captchaStore.keys().next().value;
			if (oldest) captchaStore.delete(oldest);
		}
		return {
			challengeId,
			imageSvg: renderMockCaptchaSvg(code),
			expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
			mode: 'mock'
		};
	},

	async getSession() {
		if (!activeMockSession) return null;
		return {
			...activeMockSession,
			serverNow: new Date().toISOString()
		};
	},

	async login(req) {
		const username = req.username.trim();
		const password = req.password;

		if (!username || !password.trim()) {
			throw new Error('Username dan kata sandi wajib diisi.');
		}

		if (req.captchaChallengeId) {
			const expected = captchaStore.get(req.captchaChallengeId);
			captchaStore.delete(req.captchaChallengeId);
			if (!expected || (req.captchaToken ?? '').trim() !== expected) {
				throw new Error('Kode Captcha tidak sesuai.');
			}
		}

		const matchedDemo = DEMO_ACCOUNTS.find(
			(acc) => acc.username.toLowerCase() === username.toLowerCase()
		);

		let resolvedUsername = username;
		let participantType: ParticipantType;

		if (matchedDemo) {
			if (password !== matchedDemo.password) {
				throw new Error('Kata sandi tidak sesuai dengan akun terdaftar.');
			}
			resolvedUsername = matchedDemo.username;
			participantType = matchedDemo.type;
		} else {
			if (password.trim().length < 6) {
				throw new Error('Kata sandi minimal 6 karakter.');
			}
			participantType = req.participantTypeHint ?? resolveParticipantTypeByAccount(username);
		}

		const participantConfig = cloneParticipantConfig(participantType);
		const nowMs = Date.now();
		const serverNow = new Date(nowMs).toISOString();
		const sessionExpiresAt = new Date(nowMs + SESSION_DURATION_SECONDS * 1000).toISOString();
		activeMockSession = {
			username: resolvedUsername,
			participantType,
			hasSchedule: true,
			scheduleMessage: null,
			participantConfig,
			serverNow,
			sessionExpiresAt
		};

		return {
			username: resolvedUsername,
			participantType,
			hasSchedule: true,
			scheduleMessage: null,
			participantConfig,
			serverNow,
			sessionExpiresAt
		};
	},

	async logout() {
		activeMockSession = null;
		mockTestTimers.clear();
	},

	async updateProfile(type, profile) {
		if (activeMockSession && activeMockSession.participantType === type) {
			activeMockSession = {
				...activeMockSession,
				participantConfig: {
					...activeMockSession.participantConfig,
					fields: activeMockSession.participantConfig.fields.map((f) => ({
						...f,
						value: profile[f.label] ?? f.value
					}))
				}
			};
		}
	},

	async getKraepelinBank() {
		return {
			columns: KRAEPELIN_COLUMNS.map((col) => [...col]),
			rowsPerCol: ROWS_PER_COL,
			pairsPerCol: PAIRS_PER_COL,
			secondsPerCol: SECONDS_PER_COL,
			colsPerSession: COLS_PER_SESSION,
			totalCols: TOTAL_COLS,
			totalTestSeconds: TOTAL_TEST_SECONDS,
			serverNow: new Date().toISOString()
		};
	},

	async getPapiPackage() {
		return {
			items: PAPI_QUESTIONS.map((q) => ({ ...q }))
		};
	},

	async getCfitPackage() {
		const examples: Record<number, CfitExampleDto> = {};
		const practices: Record<number, CfitPracticeItemDto[]> = {};
		const items: Record<string, CfitItemDto> = {};

		for (const sub of CFIT_SUBTESTS) {
			const ex = getCfitGuideExample(sub.id);
			examples[sub.id] = {
				...ex,
				stimulus: { ...ex.stimulus },
				optionsMedia: ex.optionsMedia ? { ...ex.optionsMedia } : undefined,
				correctKeys: ex.correctKeys ? [...ex.correctKeys] : undefined
			};

			practices[sub.id] = getCfitPracticeItems(sub.id);

			for (let q = 0; q < sub.totalQ; q++) {
				const item = getCfitQuestionItem(sub.id, q);
				items[`${sub.id}-${q}`] = {
					...item,
					stimulus: { ...item.stimulus },
					optionsMedia: item.optionsMedia ? { ...item.optionsMedia } : undefined
				};
			}
		}

		return {
			subtests: CFIT_SUBTESTS.map((s) => ({ ...s, optionKeys: [...s.optionKeys] })),
			examples,
			practices,
			items,
			serverNow: new Date().toISOString()
		};
	},

	async getTiuPackage() {
		return {
			durationSeconds: TIU_DURATION_SECONDS,
			totalQuestions: TIU_TOTAL_QUESTIONS,
			serverNow: new Date().toISOString(),
			example: getTiuGuideExample(),
			practices: getTiuPracticeItems(),
			items: Array.from({ length: TIU_TOTAL_QUESTIONS }, (_, idx) => {
				const item = getTiuQuestionItem(idx);
				return {
					...item,
					stimuli: item.stimuli.map((s) => ({ ...s })),
					options: item.options.map((opt) => ({
						key: opt.key,
						media: { ...opt.media }
					}))
				};
			})
		};
	},

	async getTbcPackage() {
		return {
			durationSeconds: TBC_DURATION_SECONDS,
			serverNow: new Date().toISOString(),
			items: TBC_QUESTIONS.map((q) => ({
				id: q.id,
				category: q.category,
				question: q.question,
				options: q.options.map((opt) => ({ ...opt }))
			}))
		};
	},

	async startTest(testId: TestId, options?: { subtestId?: number }): Promise<StartTestResponse> {
		const nowMs = Date.now();
		const nowIso = new Date(nowMs).toISOString();
		let entry = mockTestTimers.get(testId);

		if (!entry) {
			if (testId === 'cfit') {
				const totalSeconds = CFIT_SUBTESTS.reduce((sum, s) => sum + s.durationSeconds, 0);
				entry = {
					expiresAt: new Date(nowMs + totalSeconds * 1000).toISOString(),
					subtestExpiresAt: Array.from({ length: CFIT_SUBTESTS.length }, () => null)
				};
			} else if (testId === 'tiu') {
				entry = { expiresAt: new Date(nowMs + TIU_DURATION_SECONDS * 1000).toISOString() };
			} else if (testId === 'tbc') {
				entry = { expiresAt: new Date(nowMs + TBC_DURATION_SECONDS * 1000).toISOString() };
			} else if (testId === 'kraepelin') {
				entry = { expiresAt: new Date(nowMs + TOTAL_TEST_SECONDS * 1000).toISOString() };
			} else {
				entry = { expiresAt: null };
			}
			mockTestTimers.set(testId, entry);
		}

		if (testId === 'cfit') {
			const subIdx = options?.subtestId ?? 0;
			const sub = CFIT_SUBTESTS[subIdx];
			if (!sub) {
				throw new Error(`Subtest CFIT '${subIdx}' tidak valid.`);
			}
			const slots = entry.subtestExpiresAt ?? Array.from({ length: CFIT_SUBTESTS.length }, () => null);
			if (slots[subIdx] === null) {
				slots[subIdx] = new Date(nowMs + sub.durationSeconds * 1000).toISOString();
			}
			entry.subtestExpiresAt = slots;
			return {
				testId,
				status: 'in_progress',
				serverNow: nowIso,
				expiresAt: entry.expiresAt,
				subtestExpiresAt: [...slots]
			};
		}

		return {
			testId,
			status: 'in_progress',
			serverNow: nowIso,
			expiresAt: entry.expiresAt
		};
	},

	async submitTestResult(_payload) {
		return {
			accepted: true,
			receivedAt: new Date().toISOString()
		};
	},

	async finalizeAssessment(payload) {
		const year = new Date().getFullYear();
		const suffix = randomDigits(4);
		const record: SubmissionRecord = {
			receiptId: `BCS-ASM-${year}-${suffix}`,
			submittedAt: new Date().toISOString(),
			participantType: payload.participantType,
			candidateName: payload.candidateName,
			candidateCode: payload.candidateCode,
			completedTests: [...payload.completedTests]
		};
		if (activeMockSession) {
			activeMockSession = {
				...activeMockSession,
				submission: record
			};
		}
		return record;
	}
};

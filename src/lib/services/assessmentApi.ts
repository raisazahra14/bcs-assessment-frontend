import { CFIT_SUBTESTS, getCfitExample, getCfitPuzzle } from '$lib/data/cfit';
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
import { DEMO_ACCOUNTS, resolveParticipantTypeByAccount } from '$lib/data/participants';
import { TBC_DURATION_SECONDS, TBC_QUESTIONS } from '$lib/data/tbc';
import {
	TIU_DURATION_SECONDS,
	TIU_EXAMPLE_QUESTION,
	TIU_QUESTIONS,
	TIU_TOTAL_QUESTIONS
} from '$lib/data/tiu';
import type {
	CfitExampleDto,
	CfitItemDto,
	CfitPackageDto,
	FinalizeAssessmentPayload,
	KraepelinBankDto,
	LoginRequest,
	LoginResponse,
	PapiPackageDto,
	ParticipantType,
	SubmissionRecord,
	TbcPackageDto,
	TestSubmissionPayload,
	TiuPackageDto
} from '$lib/types/assessment';

export interface AssessmentApiClient {
	login(req: LoginRequest): Promise<LoginResponse>;
	logout(): Promise<void>;
	updateProfile(type: ParticipantType, profile: Record<string, string>): Promise<void>;
	getKraepelinBank(): Promise<KraepelinBankDto>;
	getPapiPackage(): Promise<PapiPackageDto>;
	getCfitPackage(): Promise<CfitPackageDto>;
	getTiuPackage(): Promise<TiuPackageDto>;
	getTbcPackage(): Promise<TbcPackageDto>;
	submitTestResult(payload: TestSubmissionPayload): Promise<{ accepted: boolean; receivedAt: string }>;
	finalizeAssessment(payload: FinalizeAssessmentPayload): Promise<SubmissionRecord>;
}

const CFIT_EXAMPLE_HINTS: Record<number, string> = {
	0: 'Jawaban contoh: C (melanjutkan arah rotasi/pola deret)',
	1: 'Jawaban contoh: A & E (dua gambar berbeda pola)',
	2: 'Jawaban contoh: C (mengikuti aturan baris dan kolom)',
	3: 'Jawaban contoh: E (kondisi letak titik identik dengan acuan)'
};

function generateReceiptSuffix(): number {
	if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
		const arr = new Uint32Array(1);
		globalThis.crypto.getRandomValues(arr);
		return 1000 + (arr[0] % 9000);
	}
	return Math.floor(1000 + Math.random() * 9000);
}

/**
 * Default mock implementation of `AssessmentApiClient`.
 * When connecting a real backend, swap or wrap this client with HTTP `fetch` calls
 * while keeping all DTO shapes and answer-key stripping intact.
 */
export const mockAssessmentApi: AssessmentApiClient = {
	async login(req) {
		const username = req.username.trim();
		const password = req.password;

		if (!username || !password.trim()) {
			throw new Error('Username dan kata sandi wajib diisi.');
		}

		const matchedDemo = DEMO_ACCOUNTS.find(
			(acc) => acc.username.toLowerCase() === username.toLowerCase()
		);

		if (matchedDemo) {
			if (password !== matchedDemo.password) {
				throw new Error('Kata sandi tidak sesuai dengan akun terdaftar.');
			}
			return {
				username: matchedDemo.username,
				participantType: matchedDemo.type
			};
		}

		if (password.trim().length < 6) {
			throw new Error('Kata sandi minimal 6 karakter.');
		}

		return {
			username,
			participantType: req.participantTypeHint ?? resolveParticipantTypeByAccount(username)
		};
	},

	async logout() {
		// No-op in client mock; backend adapter will revoke session/token here.
	},

	async updateProfile(_type, _profile) {
		// No-op in client mock; persisted locally by AssessmentStore.
	},

	async getKraepelinBank() {
		return {
			columns: KRAEPELIN_COLUMNS.map((col) => [...col]),
			rowsPerCol: ROWS_PER_COL,
			pairsPerCol: PAIRS_PER_COL,
			secondsPerCol: SECONDS_PER_COL,
			colsPerSession: COLS_PER_SESSION,
			totalCols: TOTAL_COLS,
			totalTestSeconds: TOTAL_TEST_SECONDS
		};
	},

	async getPapiPackage() {
		return {
			items: PAPI_QUESTIONS.map((q) => ({ ...q }))
		};
	},

	async getCfitPackage() {
		const examples: Record<number, CfitExampleDto> = {};
		const items: Record<string, CfitItemDto> = {};

		for (const sub of CFIT_SUBTESTS) {
			const ex = getCfitExample(sub.id);
			examples[sub.id] = {
				subtestId: sub.id,
				stimulus: {
					svg: ex.stimulusHtml,
					alt: `${sub.guideTitle} contoh soal`
				},
				answerHint: CFIT_EXAMPLE_HINTS[sub.id] ?? `Jawaban contoh: ${ex.correctKeys.join(' & ')}`
			};

			for (let q = 0; q < sub.totalQ; q++) {
				const puzzle = getCfitPuzzle(sub.id, q);
				items[`${sub.id}-${q}`] = {
					subtestId: sub.id,
					questionIndex: q,
					stimulus: {
						svg: puzzle.stimulusHtml,
						alt: `${sub.name} soal nomor ${q + 1}`
					}
				};
			}
		}

		return {
			subtests: CFIT_SUBTESTS.map((s) => ({ ...s, optionKeys: [...s.optionKeys] })),
			examples,
			items
		};
	},

	async getTiuPackage() {
		return {
			durationSeconds: TIU_DURATION_SECONDS,
			totalQuestions: TIU_TOTAL_QUESTIONS,
			example: {
				index: TIU_EXAMPLE_QUESTION.index,
				isExample: true,
				category: TIU_EXAMPLE_QUESTION.category,
				prompt: TIU_EXAMPLE_QUESTION.prompt,
				stimuli: TIU_EXAMPLE_QUESTION.stimuli.map((svg, idx) => ({
					svg,
					alt: `Contoh stimulus ${idx + 1}`
				})),
				questionIndex: TIU_EXAMPLE_QUESTION.questionIndex,
				options: TIU_EXAMPLE_QUESTION.options.map((opt) => ({
					key: opt.key,
					media: { svg: opt.svg, alt: `Contoh pilihan ${opt.key}` }
				})),
				answerHint: 'Jawaban benar: C (3 lingkaran dikali dua menjadi 6 lingkaran)'
			},
			items: TIU_QUESTIONS.map((q) => ({
				index: q.index,
				isExample: q.isExample,
				category: q.category,
				prompt: q.prompt,
				stimuli: q.stimuli.map((svg, idx) => ({
					svg,
					alt: `Soal ${q.index + 1} gambar ${idx + 1}`
				})),
				questionIndex: q.questionIndex,
				options: q.options.map((opt) => ({
					key: opt.key,
					media: { svg: opt.svg, alt: `Soal ${q.index + 1} pilihan ${opt.key}` }
				}))
			}))
		};
	},

	async getTbcPackage() {
		return {
			durationSeconds: TBC_DURATION_SECONDS,
			items: TBC_QUESTIONS.map((q) => ({
				id: q.id,
				category: q.category,
				question: q.question,
				options: q.options.map((opt) => ({ ...opt }))
			}))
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
		const suffix = generateReceiptSuffix();
		return {
			receiptId: `BCS-ASM-${year}-${suffix}`,
			submittedAt: new Date().toISOString(),
			participantType: payload.participantType,
			candidateName: payload.candidateName,
			candidateCode: payload.candidateCode,
			completedTests: [...payload.completedTests]
		};
	}
};

export const assessmentApi: AssessmentApiClient = mockAssessmentApi;

import { API_BASE_URL } from '$lib/config/env';
import {
	createHttpAssessmentApi,
	normalizeParticipantConfig,
	normalizeProxyMediaUrl
} from '$lib/services/httpAssessmentApi';
import { ApiError } from '$lib/services/httpClient';
import type {
	CaptchaChallengeDto,
	CfitPackageDto,
	FinalizeAssessmentPayload,
	KraepelinBankDto,
	LoginRequest,
	LoginResponse,
	PapiPackageDto,
	ParticipantSessionDto,
	ParticipantType,
	StartTestResponse,
	SubmissionRecord,
	TbcPackageDto,
	TestId,
	TestSubmissionPayload,
	TiuPackageDto
} from '$lib/types/assessment';

export interface AssessmentApiClient {
	getCaptchaChallenge(): Promise<CaptchaChallengeDto>;
	getSession(): Promise<ParticipantSessionDto | null>;
	login(req: LoginRequest): Promise<LoginResponse>;
	logout(): Promise<void>;
	updateProfile(type: ParticipantType, profile: Record<string, string>): Promise<void>;
	getKraepelinBank(): Promise<KraepelinBankDto>;
	getPapiPackage(): Promise<PapiPackageDto>;
	getCfitPackage(): Promise<CfitPackageDto>;
	getTiuPackage(): Promise<TiuPackageDto>;
	getTbcPackage(): Promise<TbcPackageDto>;
	startTest(testId: TestId, options?: { subtestId?: number }): Promise<StartTestResponse>;
	submitTestResult(payload: TestSubmissionPayload): Promise<{ accepted: boolean; receivedAt: string }>;
	finalizeAssessment(payload: FinalizeAssessmentPayload): Promise<SubmissionRecord>;
}

export { ApiError, createHttpAssessmentApi, normalizeParticipantConfig, normalizeProxyMediaUrl };

let unauthorizedHandler: ((error: ApiError) => void) | null = null;
let forbiddenHandler: ((error: ApiError) => void) | null = null;

export function setUnauthorizedHandler(handler: ((error: ApiError) => void) | null): void {
	unauthorizedHandler = handler;
}

export function setForbiddenHandler(handler: ((error: ApiError) => void) | null): void {
	forbiddenHandler = handler;
}

const httpApi = createHttpAssessmentApi({
	baseUrl: API_BASE_URL,
	onUnauthorized: (error) => {
		unauthorizedHandler?.(error);
	},
	onForbidden: (error) => {
		forbiddenHandler?.(error);
	}
});

let mockApiPromise: Promise<AssessmentApiClient> | null = null;

function getMockApi(): Promise<AssessmentApiClient> {
	if (!__BCS_USE_MOCK_API__) {
		return Promise.reject(new Error('Mock API is disabled in production builds.'));
	}
	if (!mockApiPromise) {
		mockApiPromise = import('./mockAssessmentApi').then((mod) => mod.mockAssessmentApi);
	}
	return mockApiPromise;
}

/**
 * Active assessment API facade.
 * Uses `mockAssessmentApi` only when `__BCS_USE_MOCK_API__` is enabled (eliminated in production builds);
 * otherwise delegates to `httpAssessmentApi`.
 */
export const assessmentApi: AssessmentApiClient = {
	async getCaptchaChallenge() {
		if (__BCS_USE_MOCK_API__) return (await getMockApi()).getCaptchaChallenge();
		return httpApi.getCaptchaChallenge();
	},
	async getSession() {
		if (__BCS_USE_MOCK_API__) return (await getMockApi()).getSession();
		return httpApi.getSession();
	},
	async login(req) {
		if (__BCS_USE_MOCK_API__) return (await getMockApi()).login(req);
		return httpApi.login(req);
	},
	async logout() {
		if (__BCS_USE_MOCK_API__) return (await getMockApi()).logout();
		return httpApi.logout();
	},
	async updateProfile(type, profile) {
		if (__BCS_USE_MOCK_API__) return (await getMockApi()).updateProfile(type, profile);
		return httpApi.updateProfile(type, profile);
	},
	async getKraepelinBank() {
		if (__BCS_USE_MOCK_API__) return (await getMockApi()).getKraepelinBank();
		return httpApi.getKraepelinBank();
	},
	async getPapiPackage() {
		if (__BCS_USE_MOCK_API__) return (await getMockApi()).getPapiPackage();
		return httpApi.getPapiPackage();
	},
	async getCfitPackage() {
		if (__BCS_USE_MOCK_API__) return (await getMockApi()).getCfitPackage();
		return httpApi.getCfitPackage();
	},
	async getTiuPackage() {
		if (__BCS_USE_MOCK_API__) return (await getMockApi()).getTiuPackage();
		return httpApi.getTiuPackage();
	},
	async getTbcPackage() {
		if (__BCS_USE_MOCK_API__) return (await getMockApi()).getTbcPackage();
		return httpApi.getTbcPackage();
	},
	async startTest(testId, options) {
		if (__BCS_USE_MOCK_API__) return (await getMockApi()).startTest(testId, options);
		return httpApi.startTest(testId, options);
	},
	async submitTestResult(payload) {
		if (__BCS_USE_MOCK_API__) return (await getMockApi()).submitTestResult(payload);
		return httpApi.submitTestResult(payload);
	},
	async finalizeAssessment(payload) {
		if (__BCS_USE_MOCK_API__) return (await getMockApi()).finalizeAssessment(payload);
		return httpApi.finalizeAssessment(payload);
	}
};

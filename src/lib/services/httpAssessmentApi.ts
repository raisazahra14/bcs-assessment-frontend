import { resolveTestModules } from '$lib/config/testCatalog';
import { ApiError, createHttpClient, type HttpClientOptions } from '$lib/services/httpClient';
import type { AssessmentApiClient } from '$lib/services/assessmentApi';
import type {
	CaptchaChallengeDto,
	CfitPackageDto,
	FinalizeAssessmentPayload,
	KraepelinBankDto,
	LoginRequest,
	LoginResponse,
	PapiPackageDto,
	ParticipantConfig,
	ParticipantSessionDto,
	ParticipantType,
	SubmissionRecord,
	TbcPackageDto,
	TestId,
	TestSubmissionPayload,
	TiuPackageDto
} from '$lib/types/assessment';

export function normalizeParticipantConfig(
	raw?: Partial<ParticipantConfig>,
	fallbackType: ParticipantType = 'kandidat-magang',
	assignedTestIds?: TestId[]
): ParticipantConfig | undefined {
	if (!raw && (!assignedTestIds || assignedTestIds.length === 0)) {
		return undefined;
	}

	const tests =
		raw?.tests && raw.tests.length > 0
			? raw.tests
			: assignedTestIds && assignedTestIds.length > 0
				? resolveTestModules(assignedTestIds)
				: [];

	const type = raw?.type ?? fallbackType;

	return {
		type,
		label: raw?.label ?? 'Peserta Asesmen',
		shortLabel: raw?.shortLabel ?? raw?.label ?? 'Peserta',
		code: raw?.code ?? '-',
		purposeCode: raw?.purposeCode,
		roleDescription: raw?.roleDescription ?? 'Sesi Asesmen PT Buana Centra Swakarsa',
		fields: raw?.fields ?? [],
		tests
	};
}

export function createHttpAssessmentApi(options: HttpClientOptions = {}): AssessmentApiClient {
	const client = createHttpClient(options);

	return {
		async getCaptchaChallenge() {
			return client.request<CaptchaChallengeDto>('/api/auth/captcha', {
				method: 'GET'
			});
		},

		async getSession() {
			try {
				const session = await client.request<ParticipantSessionDto | null>('/api/auth/session', {
					method: 'GET'
				});
				if (!session) return null;
				const normalizedConfig = normalizeParticipantConfig(
					session.participantConfig,
					session.participantType
				);
				return {
					...session,
					participantConfig: normalizedConfig ?? session.participantConfig
				};
			} catch (err) {
				if (err instanceof ApiError && err.status === 401) {
					return null;
				}
				throw err;
			}
		},

		async login(req: LoginRequest) {
			const res = await client.request<LoginResponse>('/api/auth/login', {
				method: 'POST',
				body: JSON.stringify(req),
				skipUnauthorizedCallback: true
			});
			const normalizedConfig = normalizeParticipantConfig(
				res.participantConfig,
				res.participantType,
				res.assignedTestIds
			);
			return normalizedConfig ? { ...res, participantConfig: normalizedConfig } : res;
		},

		async logout() {
			await client.request<void>('/api/auth/logout', {
				method: 'POST',
				skipUnauthorizedCallback: true
			});
		},

		async updateProfile(type: ParticipantType, profile: Record<string, string>) {
			await client.request<void>('/api/participant/profile', {
				method: 'PATCH',
				body: JSON.stringify({ participantType: type, profile })
			});
		},

		async getKraepelinBank() {
			return client.request<KraepelinBankDto>('/api/tests/kraepelin', {
				method: 'GET'
			});
		},

		async getPapiPackage() {
			return client.request<PapiPackageDto>('/api/tests/papi', {
				method: 'GET'
			});
		},

		async getCfitPackage() {
			return client.request<CfitPackageDto>('/api/tests/cfit', {
				method: 'GET'
			});
		},

		async getTiuPackage() {
			return client.request<TiuPackageDto>('/api/tests/tiu', {
				method: 'GET'
			});
		},

		async getTbcPackage() {
			return client.request<TbcPackageDto>('/api/tests/tbc', {
				method: 'GET'
			});
		},

		async submitTestResult(payload: TestSubmissionPayload) {
			return client.request<{ accepted: boolean; receivedAt: string }>(
				`/api/tests/${encodeURIComponent(payload.testId)}/submit`,
				{
					method: 'POST',
					body: JSON.stringify(payload)
				}
			);
		},

		async finalizeAssessment(payload: FinalizeAssessmentPayload) {
			return client.request<SubmissionRecord>('/api/assessment/finalize', {
				method: 'POST',
				body: JSON.stringify(payload)
			});
		}
	};
}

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
	StartTestResponse,
	SubmissionRecord,
	TbcPackageDto,
	TestId,
	TestSubmissionPayload,
	TiuPackageDto,
	VisualMedia
} from '$lib/types/assessment';

export function normalizeProxyMediaUrl(
	imageUrl: string | undefined,
	baseUrl = ''
): string | undefined {
	if (!imageUrl || baseUrl.trim() !== '') {
		return imageUrl;
	}
	try {
		const parsed = new URL(imageUrl);
		if (
			(parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
			parsed.pathname.startsWith('/api/media/')
		) {
			return `${parsed.pathname}${parsed.search}`;
		}
	} catch {
		return imageUrl;
	}
	return imageUrl;
}

function normalizeVisualMedia(media: VisualMedia, baseUrl: string): VisualMedia {
	const normalizedUrl = normalizeProxyMediaUrl(media.imageUrl, baseUrl);
	if (normalizedUrl === media.imageUrl) {
		return media;
	}
	return {
		...media,
		imageUrl: normalizedUrl
	};
}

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
	const baseUrl = (options.baseUrl ?? '').trim();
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
			const pkg = await client.request<CfitPackageDto>('/api/tests/cfit', {
				method: 'GET'
			});
			if (baseUrl !== '') {
				return pkg;
			}
			const examples: CfitPackageDto['examples'] = {};
			for (const [key, ex] of Object.entries(pkg.examples ?? {})) {
				examples[Number(key)] = {
					...ex,
					stimulus: normalizeVisualMedia(ex.stimulus, baseUrl),
					optionsMedia: ex.optionsMedia ? normalizeVisualMedia(ex.optionsMedia, baseUrl) : undefined
				};
			}
			const items: CfitPackageDto['items'] = {};
			for (const [key, item] of Object.entries(pkg.items ?? {})) {
				items[key] = {
					...item,
					stimulus: normalizeVisualMedia(item.stimulus, baseUrl),
					optionsMedia: item.optionsMedia ? normalizeVisualMedia(item.optionsMedia, baseUrl) : undefined
				};
			}
			return {
				...pkg,
				examples,
				items
			};
		},

		async getTiuPackage() {
			const pkg = await client.request<TiuPackageDto>('/api/tests/tiu', {
				method: 'GET'
			});
			if (baseUrl !== '') {
				return pkg;
			}
			return {
				...pkg,
				example: pkg.example
					? {
							...pkg.example,
							stimuli: (pkg.example.stimuli ?? []).map((s) => normalizeVisualMedia(s, baseUrl)),
							options: (pkg.example.options ?? []).map((opt) => ({
								...opt,
								media: normalizeVisualMedia(opt.media, baseUrl)
							}))
						}
					: pkg.example,
				items: (pkg.items ?? []).map((item) => ({
					...item,
					stimuli: (item.stimuli ?? []).map((s) => normalizeVisualMedia(s, baseUrl)),
					options: (item.options ?? []).map((opt) => ({
						...opt,
						media: normalizeVisualMedia(opt.media, baseUrl)
					}))
				}))
			};
		},

		async getTbcPackage() {
			return client.request<TbcPackageDto>('/api/tests/tbc', {
				method: 'GET'
			});
		},

		async startTest(testId: TestId, startOptions?: { subtestId?: number }) {
			const payload =
				startOptions?.subtestId !== undefined ? { subtestId: startOptions.subtestId } : {};
			return client.request<StartTestResponse>(
				`/api/tests/${encodeURIComponent(testId)}/start`,
				{
					method: 'POST',
					body: JSON.stringify(payload)
				}
			);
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

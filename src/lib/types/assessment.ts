export type ParticipantType = 'karyawan' | 'kandidat-karyawan' | 'kandidat-magang';

export type TestId = 'kraepelin' | 'papi' | 'cfit' | 'tiu' | 'tbc';

export interface ParticipantProfileField {
	label: string;
	value: string;
	type: 'text' | 'email' | 'tel' | 'select';
	options?: string[];
}

export interface TestModuleMeta {
	id: TestId;
	code?: string;
	version?: string;
	name: string;
	shortName: string;
	duration: string;
	itemsLabel: string;
	totalItems: number;
	desc: string;
	route: string;
	icon: string;
	categoryTag: string;
}

export interface ParticipantConfig {
	type: ParticipantType;
	label: string;
	shortLabel: string;
	code: string;
	roleDescription: string;
	fields: ParticipantProfileField[];
	tests: TestModuleMeta[];
}

export type TestStatus = 'not_started' | 'in_progress' | 'completed';

export interface TestProgressRecord {
	status: TestStatus;
	answeredCount: number;
	totalCount: number;
	updatedAt?: string;
	completedAt?: string;
	summary?: string;
	answers?: Record<string, unknown>;
}

export interface SubmissionRecord {
	receiptId: string;
	submittedAt: string;
	participantType: ParticipantType;
	candidateName: string;
	candidateCode: string;
	completedTests: TestId[];
}

export interface PapiQuestion {
	num: number;
	a: string;
	b: string;
}

export interface CfitSubtestConfig {
	id: number;
	name: string;
	sidebarLabel: string;
	badge: string;
	durationSeconds: number;
	durationLabel: string;
	guideTitle: string;
	guideBody: string;
	totalQ: number;
	multiPick: 1 | 2;
	optionKeys: string[];
}

export interface TiuQuestion {
	index: number;
	isExample?: boolean;
	category: string;
	prompt: string;
	stimuli: string[];
	questionIndex: number;
	options: { key: 'A' | 'B' | 'C' | 'D' | 'E'; svg: string }[];
	correctKey: 'A' | 'B' | 'C' | 'D' | 'E';
}

export interface TbcQuestion {
	id: number;
	category: string;
	question: string;
	options: { key: 'A' | 'B' | 'C' | 'D'; text: string }[];
	correctKey: 'A' | 'B' | 'C' | 'D';
}

export interface VisualMedia {
	svg?: string;
	imageUrl?: string;
	alt?: string;
}

export type CfitStimulusLayout = 'series' | 'classification' | 'matrix' | 'topology';

export type CfitExampleLayout = CfitStimulusLayout;

export interface CfitItemDto {
	subtestId: number;
	questionIndex: number;
	stimulus: VisualMedia;
	optionsMedia?: VisualMedia;
	layout?: CfitStimulusLayout;
	promptLabel?: string;
}

export interface CfitExampleDto {
	subtestId: number;
	stimulus: VisualMedia;
	optionsMedia?: VisualMedia;
	layout?: CfitStimulusLayout;
	promptLabel?: string;
	correctKeys?: string[];
	answerHint: string;
}

export interface ServerTimerMeta {
	serverNow?: string;
	expiresAt?: string;
}

export interface CfitPackageDto extends ServerTimerMeta {
	subtests: CfitSubtestConfig[];
	examples: Record<number, CfitExampleDto>;
	items: Record<string, CfitItemDto>;
	subtestExpiresAt?: (string | null)[];
}

export interface TiuItemDto {
	index: number;
	isExample?: boolean;
	category: string;
	prompt: string;
	stimuli: VisualMedia[];
	questionIndex: number;
	options: { key: 'A' | 'B' | 'C' | 'D' | 'E'; media: VisualMedia }[];
}

export interface TiuExampleDto extends TiuItemDto {
	correctKey?: 'A' | 'B' | 'C' | 'D' | 'E';
	answerHint: string;
}

export interface TiuPackageDto extends ServerTimerMeta {
	durationSeconds: number;
	totalQuestions: number;
	example: TiuExampleDto;
	items: TiuItemDto[];
}

export interface TbcItemDto {
	id: number;
	category: string;
	question: string;
	options: { key: 'A' | 'B' | 'C' | 'D'; text: string }[];
}

export interface TbcPackageDto extends ServerTimerMeta {
	durationSeconds: number;
	items: TbcItemDto[];
}

export interface KraepelinBankDto extends ServerTimerMeta {
	columns: number[][];
	rowsPerCol: number;
	pairsPerCol: number;
	secondsPerCol: number;
	colsPerSession: number;
	totalCols: number;
	totalTestSeconds: number;
}

export interface PapiPackageDto {
	items: PapiQuestion[];
}

export interface CaptchaChallengeDto {
	challengeId: string;
	imageSvg?: string;
	imageUrl?: string;
	expiresAt?: string;
	mode: 'server' | 'turnstile' | 'mock';
}

export interface ParticipantSessionDto {
	username: string;
	participantType: ParticipantType;
	participantConfig: ParticipantConfig;
	progress?: Partial<Record<TestId, TestProgressRecord>>;
	submission?: SubmissionRecord | null;
	serverNow?: string;
}

export interface LoginRequest {
	username: string;
	password: string;
	participantTypeHint?: ParticipantType;
	captchaToken?: string;
	captchaChallengeId?: string;
}

export interface LoginResponse {
	username: string;
	participantType: ParticipantType;
	token?: string;
	participantConfig?: ParticipantConfig;
	assignedTestIds?: TestId[];
	progress?: Partial<Record<TestId, TestProgressRecord>>;
	submission?: SubmissionRecord | null;
	serverNow?: string;
}

export interface TestSubmissionPayload {
	testId: TestId;
	participantType: ParticipantType;
	username: string;
	answeredCount: number;
	totalCount: number;
	answers: Record<string, unknown>;
	startedAt?: string;
	completedAt: string;
	summary?: string;
}

export interface FinalizeAssessmentPayload {
	participantType: ParticipantType;
	username: string;
	candidateName: string;
	candidateCode: string;
	profile: Record<string, string>;
	completedTests: TestId[];
	testAnswers: Partial<Record<TestId, Record<string, unknown>>>;
}

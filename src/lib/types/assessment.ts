export type ParticipantType = 'karyawan' | 'kandidat-karyawan' | 'kandidat-magang';

export type TestId = 'kraepelin' | 'papi' | 'cfit' | 'tiu' | 'tbc';

export interface ParticipantProfileField {
	label: string;
	value: string;
	type: 'text' | 'email' | 'tel';
}

export interface TestModuleMeta {
	id: TestId;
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
}

export interface SubmissionRecord {
	receiptId: string;
	submittedAt: string;
	participantType: ParticipantType;
	candidateName: string;
	candidateCode: string;
	completedTests: TestId[];
}

export interface JobVacancy {
	id: string;
	reqCode: string;
	title: string;
	division: 'Operations' | 'Fleet' | 'Warehouse' | 'Corporate';
	divisionLabel: string;
	employmentType: string;
	location: string;
	summary: string;
	searchKeywords: string;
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

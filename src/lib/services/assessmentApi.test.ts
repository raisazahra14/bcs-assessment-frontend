import { describe, expect, it } from 'vitest';
import { assessmentApi } from './assessmentApi';

describe('assessmentApi backend-ready adapter', () => {
	it('strips answer keys from CFIT, TIU, and TBC question DTOs', async () => {
		const cfit = await assessmentApi.getCfitPackage();
		expect(Object.keys(cfit.items)).toHaveLength(50);
		expect(Object.keys(cfit.examples)).toHaveLength(4);
		expect(cfit.practices).toBeDefined();
		expect(Object.keys(cfit.practices!)).toHaveLength(4);
		for (const sub of cfit.subtests) {
			expect((cfit.practices![sub.id] ?? []).length).toBeGreaterThanOrEqual(1);
		}
		for (const example of Object.values(cfit.examples)) {
			expect(example.stimulus.svg).toBeTruthy();
			expect(example.answerHint).toBeTruthy();
		}
		for (const item of Object.values(cfit.items)) {
			expect('correctKeys' in item).toBe(false);
			expect(item.stimulus.imageUrl).toBeTruthy();
			if (item.subtestId === 1) {
				expect(item.optionsMedia).toBeUndefined();
			} else {
				expect(item.optionsMedia?.imageUrl).toBeTruthy();
			}
		}

		const tiu = await assessmentApi.getTiuPackage();
		expect(tiu.example.answerHint).toBeTruthy();
		expect(tiu.example.correctKey).toBe('B');
		expect(tiu.example.stimuli[0].imageUrl).toBe('/images/tiu5/practice/example/s1.svg');
		expect(tiu.practices).toHaveLength(2);
		expect(tiu.items).toHaveLength(30);
		for (const item of tiu.items) {
			expect('correctKey' in item).toBe(false);
			expect(item.stimuli).toHaveLength(4);
			expect(item.stimuli[0].imageUrl).toBeTruthy();
			expect(item.stimuli[1].imageUrl).toBeTruthy();
			expect(item.stimuli[2].imageUrl).toBeTruthy();
			expect(item.stimuli[3].svg).toBeTruthy();
			expect(item.options).toHaveLength(5);
			for (const opt of item.options) {
				expect(opt.media.imageUrl).toBeTruthy();
			}
		}

		const tbc = await assessmentApi.getTbcPackage();
		expect(tbc.items).toHaveLength(10);
		for (const item of tbc.items) {
			expect('correctKey' in item).toBe(false);
			expect(item.options).toHaveLength(4);
		}
	});

	it('validates demo credentials and custom invite passwords on login', async () => {
		await expect(
			assessmentApi.login({
				username: 'nadia.putri@kampus.ac.id',
				password: 'wrong-password'
			})
		).rejects.toThrow();

		const demoOk = await assessmentApi.login({
			username: 'dimas.wijaya@email.com',
			password: 'bcs-assessment-2026'
		});
		expect(demoOk.participantType).toBe('kandidat-karyawan');
		expect(demoOk.hasSchedule).toBe(true);
		expect(demoOk.scheduleMessage).toBeNull();

		await expect(
			assessmentApi.login({
				username: 'custom.user@email.com',
				password: '123'
			})
		).rejects.toThrow();

		const customOk = await assessmentApi.login({
			username: 'custom.user@email.com',
			password: 'secret-invite-pass'
		});
		expect(customOk.username).toBe('custom.user@email.com');
		expect(customOk.participantConfig?.tests.length).toBeGreaterThan(0);
	});

	it('issues server-style mock captcha challenges and rejects invalid captcha tokens', async () => {
		const challenge = await assessmentApi.getCaptchaChallenge();
		expect(challenge.challengeId).toBeTruthy();
		expect(challenge.imageSvg).toContain('<svg');
		expect(challenge.mode).toBe('mock');

		await expect(
			assessmentApi.login({
				username: 'dimas.wijaya@email.com',
				password: 'bcs-assessment-2026',
				captchaChallengeId: challenge.challengeId,
				captchaToken: '000000'
			})
		).rejects.toThrow('Kode Captcha tidak sesuai.');
	});

	it('generates receipt records using dynamic year on finalizeAssessment', async () => {
		const currentYear = String(new Date().getFullYear());
		const rec = await assessmentApi.finalizeAssessment({
			participantType: 'kandidat-magang',
			username: 'nadia.putri@kampus.ac.id',
			candidateName: 'Nadia Putri',
			candidateCode: 'REC02001',
			profile: { Nama: 'Nadia Putri' },
			completedTests: ['kraepelin', 'papi', 'cfit'],
			testAnswers: {}
		});
		expect(rec.receiptId.startsWith(`BCS-ASM-${currentYear}-`)).toBe(true);
		expect(rec.completedTests).toEqual(['kraepelin', 'papi', 'cfit']);
	});

	it('starts CFIT subtest and TIU timers idempotently via startTest', async () => {
		await assessmentApi.logout();

		const cfitStart0 = await assessmentApi.startTest('cfit', { subtestId: 0 });
		expect(cfitStart0.testId).toBe('cfit');
		expect(cfitStart0.status).toBe('in_progress');
		expect(cfitStart0.serverNow).toBeTruthy();
		expect(cfitStart0.expiresAt).toBeTruthy();
		expect(cfitStart0.subtestExpiresAt).toHaveLength(4);
		expect(cfitStart0.subtestExpiresAt?.[0]).toBeTruthy();
		expect(cfitStart0.subtestExpiresAt?.[1]).toBeNull();

		const cfitStart0Repeat = await assessmentApi.startTest('cfit', { subtestId: 0 });
		expect(cfitStart0Repeat.subtestExpiresAt?.[0]).toBe(cfitStart0.subtestExpiresAt?.[0]);

		const cfitStart1 = await assessmentApi.startTest('cfit', { subtestId: 1 });
		expect(cfitStart1.subtestExpiresAt?.[1]).toBeTruthy();

		const tiuStart1 = await assessmentApi.startTest('tiu');
		expect(tiuStart1.testId).toBe('tiu');
		expect(tiuStart1.status).toBe('in_progress');
		expect(tiuStart1.expiresAt).toBeTruthy();

		const tiuStart2 = await assessmentApi.startTest('tiu');
		expect(tiuStart2.expiresAt).toBe(tiuStart1.expiresAt);
	});
});

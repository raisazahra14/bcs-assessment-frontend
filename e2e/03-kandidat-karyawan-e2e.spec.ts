import { expect, test } from '@playwright/test';
import { getParticipantDbSnapshot, resetDemoParticipants } from './helpers/db';
import {
	completeKraepelin,
	completePanduan,
	completePapi,
	completeTbc,
	completeTiuWithStartVerification,
	DEMO_ACCOUNTS,
	finalizeAssessmentOnDashboard,
	loginWithServerCaptcha
} from './helpers/flows';

test.describe('03. Kandidat — Karyawan Full E2E (Dimas Wijaya)', () => {
	const account = DEMO_ACCOUNTS.kandidatKaryawan;

	test.beforeEach(() => {
		resetDemoParticipants([account.username]);
	});

	test('completes profile check, TIU (/start + SVG media + timeout auto-submit), TBC*, Kraepelin, PAPI, and Finalize', async ({
		page
	}) => {
		await completePanduan(page);
		await loginWithServerCaptcha(page, account.username, account.password);

		// Verify Kandidat Karyawan metadata & 4 modules
		await expect(page.getByText(account.label, { exact: true })).toBeVisible();
		await expect(page.getByText(account.code).first()).toBeVisible();
		await expect(page.getByText('0 / 4 Tes Selesai')).toBeVisible();

		// Step 1: Verify Kandidat Karyawan specific profile fields and save
		await page.getByRole('button', { name: /Periksa \/ Ubah Data Diri/i }).click();
		await expect(page.getByLabel('Posisi yang Dilamar')).toHaveValue('Supply Chain Supervisor');
		await expect(page.getByLabel('Pendidikan Terakhir')).toHaveValue('S1 Teknik Industri');
		await expect(page.getByLabel('Kode Kandidat')).toHaveValue('BCS-KND-2026-084');

		const [patchRes] = await Promise.all([
			page.waitForResponse(
				(res) =>
					res.url().includes('/api/participant/profile') && res.request().method() === 'PATCH'
			),
			page.getByRole('button', { name: 'Simpan Data Diri' }).click()
		]);
		expect(patchRes.status()).toBe(204);
		await expect(page.getByText('Perubahan data diri berhasil disimpan.')).toBeVisible();

		// Step 2a: TIU (/start + signed SVG + DB timeout auto-submit on reload)
		await completeTiuWithStartVerification(page, {
			testTimeoutAutoSubmit: true,
			username: account.username
		});
		await expect(page.getByText('1 / 4 Tes Selesai')).toBeVisible();

		// Step 2b: TBC* (verifies widened mapped_aspect_code migration)
		await completeTbc(page);
		await expect(page.getByText('2 / 4 Tes Selesai')).toBeVisible();

		// Step 2c: Kraepelin
		await completeKraepelin(page);
		await expect(page.getByText('3 / 4 Tes Selesai')).toBeVisible();

		// Step 2d: PAPI
		await completePapi(page);
		await expect(page.getByText('4 / 4 Tes Selesai')).toBeVisible();

		// Step 3: Finalize 4 modules
		const receiptId = await finalizeAssessmentOnDashboard(page, 4);

		// Verify real PostgreSQL state
		const snap = getParticipantDbSnapshot(account.username);
		expect(snap.participant.status).toBe('submitted');
		expect(snap.participant.is_locked).toBe(true);
		expect(snap.attempts.map((a) => `${a.slug}:${a.status}`)).toEqual([
			'kraepelin:completed',
			'papi:completed',
			'tbc:completed',
			'tiu:completed'
		]);
		expect(snap.scores.map((s) => s.slug)).toEqual(['kraepelin', 'papi', 'tbc', 'tiu']);
		expect(snap.submission?.receipt_id).toBe(receiptId);
		expect(snap.submission?.completed_tests_json).toEqual(['kraepelin', 'papi', 'tiu', 'tbc']);
	});
});

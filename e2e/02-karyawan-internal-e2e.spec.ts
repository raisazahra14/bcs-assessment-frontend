import { expect, test } from '@playwright/test';
import { getParticipantDbSnapshot, resetDemoParticipants } from './helpers/db';
import {
	completeCfitWithStartVerification,
	completeKraepelin,
	completePapi,
	completePanduan,
	DEMO_ACCOUNTS,
	finalizeAssessmentOnDashboard,
	loginWithServerCaptcha
} from './helpers/flows';

test.describe('02. Karyawan Internal Full E2E (Raka Pratama)', () => {
	const account = DEMO_ACCOUNTS.karyawan;

	test.beforeEach(() => {
		resetDemoParticipants([account.username]);
	});

	test('completes profile edit, CFIT (/start + Subtest 1 + timeout auto-advance), Kraepelin, PAPI, and Finalize', async ({
		page
	}) => {
		await completePanduan(page);
		await loginWithServerCaptcha(page, account.username, account.password);

		// Verify Karyawan-specific dashboard metadata & 3 modules
		await expect(page.getByText(account.label, { exact: true })).toBeVisible();
		await expect(page.getByText(account.code).first()).toBeVisible();
		await expect(page.getByText('0 / 3 Tes Selesai')).toBeVisible();

		// Step 1: Profile validation & PATCH /api/participant/profile persistence
		await page.getByRole('button', { name: /Periksa \/ Ubah Data Diri/i }).click();
		await expect(page.getByLabel('NIK')).toHaveValue('BCS-04192');
		await expect(page.getByLabel('Departemen')).toHaveValue('Supply Chain & Port');

		// Trigger inline validation error with short WhatsApp number
		const waInput = page.getByLabel('No. WhatsApp');
		await waInput.fill('0812');
		await page.getByRole('button', { name: 'Simpan Data Diri' }).click();
		await expect(page.getByText(/Nomor HP\/WhatsApp minimal 9 digit angka/i)).toBeVisible();

		// Fix with valid WhatsApp number & save to Laravel
		const updatedPhone = '0812-9988-7766';
		await waInput.fill(updatedPhone);
		const [patchRes] = await Promise.all([
			page.waitForResponse(
				(res) =>
					res.url().includes('/api/participant/profile') && res.request().method() === 'PATCH'
			),
			page.getByRole('button', { name: 'Simpan Data Diri' }).click()
		]);
		expect(patchRes.status()).toBe(204);
		await expect(page.getByText('Perubahan data diri berhasil disimpan.')).toBeVisible();

		// Reload and verify backend persisted phone change
		await page.reload();
		await page.getByRole('button', { name: /Periksa \/ Ubah Data Diri/i }).click();
		await expect(page.getByLabel('No. WhatsApp')).toHaveValue(updatedPhone);
		await page.getByRole('button', { name: /Tutup Form Data Diri/i }).click();

		// Step 2a: CFIT with /start verification, SVG media check, and Subtest 1 timeout -> Subtest 2
		await completeCfitWithStartVerification(page, {
			testAutoAdvanceSubtest1: true,
			username: account.username
		});
		await expect(page.getByText('1 / 3 Tes Selesai')).toBeVisible();

		// Step 2b: Kraepelin
		await completeKraepelin(page);
		await expect(page.getByText('2 / 3 Tes Selesai')).toBeVisible();

		// Step 2c: PAPI
		await completePapi(page);
		await expect(page.getByText('3 / 3 Tes Selesai')).toBeVisible();

		// Step 3: Finalize & Lock
		const receiptId = await finalizeAssessmentOnDashboard(page, 3);

		// Locked assessment prevents re-entering exam routes
		await page.goto('/tes/cfit');
		await page.waitForURL((url) => url.pathname === '/');

		// Verify real PostgreSQL state
		const snap = getParticipantDbSnapshot(account.username);
		expect(snap.participant.status).toBe('submitted');
		expect(snap.participant.is_locked).toBe(true);
		expect(snap.participant.current_session_expires_at).toBeNull();
		expect(snap.participant.phone).toBe(updatedPhone);
		expect(snap.attempts.map((a) => `${a.slug}:${a.status}`)).toEqual([
			'cfit:completed',
			'kraepelin:completed',
			'papi:completed'
		]);
		expect(snap.scores.map((s) => s.slug)).toEqual(['cfit', 'kraepelin', 'papi']);
		expect(snap.submission?.receipt_id).toBe(receiptId);
		expect(snap.submission?.completed_tests_json).toEqual(['kraepelin', 'papi', 'cfit']);
	});
});

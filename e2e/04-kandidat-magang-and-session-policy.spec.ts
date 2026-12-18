import { expect, test } from '@playwright/test';
import {
	expireParticipantSessionInDb,
	getParticipantDbSnapshot,
	resetDemoParticipants
} from './helpers/db';
import {
	completeCfitWithStartVerification,
	completeKraepelin,
	completePanduan,
	completePapi,
	DEMO_ACCOUNTS,
	finalizeAssessmentOnDashboard,
	loginWithServerCaptcha
} from './helpers/flows';

test.describe('04. Kandidat — Magang & 2-Hour Session Quota Policies', () => {
	test.afterAll(() => {
		resetDemoParticipants();
	});

	test('completes Kandidat — Magang full E2E (Nadia Putri: profile, CFIT, Kraepelin, PAPI, Finalize)', async ({
		page
	}) => {
		const account = DEMO_ACCOUNTS.kandidatMagang;
		resetDemoParticipants([account.username]);

		await completePanduan(page);
		await loginWithServerCaptcha(page, account.username, account.password);

		await expect(page.getByText(account.label, { exact: true })).toBeVisible();
		await expect(page.getByText(account.code).first()).toBeVisible();
		await expect(page.getByText('0 / 3 Tes Selesai')).toBeVisible();

		// Verify Magang-specific profile fields
		await page.getByRole('button', { name: /Periksa \/ Ubah Data Diri/i }).click();
		await expect(page.getByLabel('Jenjang Pendidikan')).toHaveValue('S1 (Semester 7)');
		await expect(page.getByLabel('Program Studi (Prodi)')).toHaveValue('Manajemen Logistik');
		await expect(page.getByLabel('Posisi Magang')).toHaveValue('Warehouse Operations Intern');
		await expect(page.getByLabel('Periode Magang')).toHaveValue('Januari – Juni 2027');
		await expect(page.getByLabel('Kode Kandidat')).toHaveValue('BCS-MGG-2026-019');
		await page.getByRole('button', { name: /Tutup Form Data Diri/i }).click();

		await completeCfitWithStartVerification(page);
		await expect(page.getByText('1 / 3 Tes Selesai')).toBeVisible();

		await completeKraepelin(page);
		await expect(page.getByText('2 / 3 Tes Selesai')).toBeVisible();

		await completePapi(page);
		await expect(page.getByText('3 / 3 Tes Selesai')).toBeVisible();

		const receiptId = await finalizeAssessmentOnDashboard(page, 3);

		const snap = getParticipantDbSnapshot(account.username);
		expect(snap.participant.status).toBe('submitted');
		expect(snap.participant.is_locked).toBe(true);
		expect(snap.scores.map((s) => s.slug)).toEqual(['cfit', 'kraepelin', 'papi']);
		expect(snap.submission?.receipt_id).toBe(receiptId);
	});

	test('enforces 2-hour session expiry & 1-session lock for Kandidat (Nadia Putri)', async ({
		page
	}) => {
		const account = DEMO_ACCOUNTS.kandidatMagang;
		resetDemoParticipants([account.username]);

		await completePanduan(page);
		await loginWithServerCaptcha(page, account.username, account.password);

		// Create an in-progress attempt in DB before session expires
		await page.goto('/tes/papi');
		await page.getByRole('button', { name: /Mulai Tes Personality/i }).click();
		await page.keyboard.press('KeyA');
		await page.getByRole('button', { name: 'Selesaikan' }).click();
		await expect(page.getByRole('dialog')).toBeVisible();

		// Expire the 2-hour session window in PostgreSQL
		expireParticipantSessionInDb(account.username, 60);

		// Navigating/calling an authenticated endpoint triggers 401 SESSION_EXPIRED
		const [expiredRes] = await Promise.all([
			page.waitForResponse(
				(res) => res.url().includes('/api/tests/papi/submit') && res.request().method() === 'POST'
			),
			page.getByRole('button', { name: 'Ya, Selesaikan' }).click()
		]);
		expect(expiredRes.status()).toBe(401);
		const expiredBody = (await expiredRes.json()) as { code?: string };
		expect(expiredBody.code).toBe('SESSION_EXPIRED');

		// Redirects to /login with authoritative session-expired banner
		await page.waitForURL('**/login');
		await expect(page.getByText('Sesi Asesmen Berakhir (Batas 2 Jam)')).toBeVisible();
		await expect(page.getByText(/akun kandidat Anda kini terkunci/i)).toBeVisible();

		// DB progress was wiped and candidate is session-locked
		const snap = getParticipantDbSnapshot(account.username);
		expect(snap.participant.session_locked).toBe(true);
		expect(snap.participant.status).toBe('expired');
		expect(snap.attempts).toHaveLength(0);

		// 2nd login attempt is rejected with 403 SESSION_QUOTA_EXCEEDED
		await loginWithServerCaptcha(page, account.username, account.password, {
			expectedStatus: 403
		});
		await expect(page.getByText(/akun kandidat ini telah berakhir dan akun terkunci/i)).toBeVisible();
	});

	test('allows up to 3 sessions for Karyawan Internal (Raka Pratama) and locks on 4th login', async ({
		page
	}) => {
		const account = DEMO_ACCOUNTS.karyawan;
		resetDemoParticipants([account.username]);

		await completePanduan(page);

		// Session 1
		await loginWithServerCaptcha(page, account.username, account.password);
		expect(getParticipantDbSnapshot(account.username).participant.session_count).toBe(1);

		expireParticipantSessionInDb(account.username, 60);
		const [exp1] = await Promise.all([
			page.waitForResponse(
				(res) => res.url().includes('/api/tests/papi') && res.request().method() === 'GET'
			),
			page.locator('a[href="/tes/papi"]').click()
		]);
		expect(exp1.status()).toBe(401);
		await page.waitForURL('**/login');
		await expect(page.getByText(/masih memiliki 2 kali kesempatan login ulang/i)).toBeVisible();

		// Session 2
		await loginWithServerCaptcha(page, account.username, account.password);
		expect(getParticipantDbSnapshot(account.username).participant.session_count).toBe(2);

		expireParticipantSessionInDb(account.username, 60);
		const [exp2] = await Promise.all([
			page.waitForResponse(
				(res) => res.url().includes('/api/tests/papi') && res.request().method() === 'GET'
			),
			page.locator('a[href="/tes/papi"]').click()
		]);
		expect(exp2.status()).toBe(401);
		await page.waitForURL('**/login');
		await expect(page.getByText(/masih memiliki 1 kali kesempatan login ulang/i)).toBeVisible();

		// Session 3 (final allowed session)
		await loginWithServerCaptcha(page, account.username, account.password);
		expect(getParticipantDbSnapshot(account.username).participant.session_count).toBe(3);

		expireParticipantSessionInDb(account.username, 60);
		const [exp3] = await Promise.all([
			page.waitForResponse(
				(res) => res.url().includes('/api/tests/papi') && res.request().method() === 'GET'
			),
			page.locator('a[href="/tes/papi"]').click()
		]);
		expect(exp3.status()).toBe(401);
		await page.waitForURL('**/login');
		await expect(page.getByText(/seluruh 3 kesempatan sesi/i)).toBeVisible();

		// 4th login attempt blocked with 403 SESSION_QUOTA_EXCEEDED
		await loginWithServerCaptcha(page, account.username, account.password, {
			expectedStatus: 403
		});
		await expect(page.getByText(/maksimal 3 sesi telah digunakan/i)).toBeVisible();
	});
});

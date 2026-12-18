import { expect, test } from '@playwright/test';
import { getParticipantDbSnapshot, resetDemoParticipants } from './helpers/db';
import { completePanduan, DEMO_ACCOUNTS, loginWithServerCaptcha } from './helpers/flows';

test.describe('01. Auth, Captcha, SSR Guards & Module Authorization', () => {
	test.beforeEach(() => {
		resetDemoParticipants([
			DEMO_ACCOUNTS.karyawan.username,
			DEMO_ACCOUNTS.kandidatKaryawan.username
		]);
	});

	test('validates panduan consent, rejects wrong captcha, logs in with server captcha, and logs out cleanly', async ({
		page,
		context
	}) => {
		await page.goto('/');
		await page.waitForURL('**/panduan');
		await page.waitForLoadState('networkidle');

		// Cannot continue before opening Tab 2
		await expect(async () => {
			await page.getByRole('button', { name: /Setuju dan Lanjutkan/i }).click();
			await expect(
				page.getByText(/Silakan baca tab "Panduan Akun & Sistem" terlebih dahulu/i)
			).toBeVisible({ timeout: 500 });
		}).toPass();

		// Open Tab 2, still blocked without checking consent checkbox
		await page.locator('#tab-panduan').click();
		await page.getByRole('button', { name: /Setuju dan Lanjutkan/i }).click();
		await expect(
			page.getByText(/Silakan centang persetujuan syarat dan ketentuan/i)
		).toBeVisible();

		// Complete Panduan -> Login
		await completePanduan(page);

		// Wrong captcha must be rejected by Laravel (400 BAD_CAPTCHA)
		await loginWithServerCaptcha(
			page,
			DEMO_ACCOUNTS.karyawan.username,
			DEMO_ACCOUNTS.karyawan.password,
			{ wrongCaptcha: true, expectedStatus: 400 }
		);
		await expect(page.getByText(/Kode captcha tidak sesuai/i)).toBeVisible();

		// Valid server-issued captcha succeeds and issues HTTP-only bcs_session cookie
		await loginWithServerCaptcha(
			page,
			DEMO_ACCOUNTS.karyawan.username,
			DEMO_ACCOUNTS.karyawan.password
		);
		const cookies = await context.cookies();
		const sessionCookie = cookies.find((c) => c.name === 'bcs_session');
		expect(sessionCookie).toBeTruthy();
		expect(sessionCookie?.httpOnly).toBe(true);

		// Reload verifies SSR session hydration on /
		await page.reload();
		await expect(page.getByRole('heading', { name: /Selamat Datang, Raka Pratama!/i })).toBeVisible();

		// Karyawan cannot access TIU or TBC routes (redirected back to /)
		await page.goto('/tes/tiu');
		await page.waitForURL((url) => url.pathname === '/');
		await page.goto('/tes/tbc');
		await page.waitForURL((url) => url.pathname === '/');

		// Logout revokes session and redirects to /panduan
		await page.getByRole('button', { name: 'Keluar dari akun' }).click();
		const [logoutRes] = await Promise.all([
			page.waitForResponse(
				(res) => res.url().includes('/api/auth/logout') && res.request().method() === 'POST'
			),
			page.getByRole('button', { name: 'Ya, Keluar' }).click()
		]);
		expect(logoutRes.status()).toBe(204);
		await page.waitForURL('**/panduan');

		const snap = getParticipantDbSnapshot(DEMO_ACCOUNTS.karyawan.username);
		expect(snap.activeSessionsCount).toBe(0);

		// Protected route redirects back to /panduan after logout
		await page.goto('/');
		await page.waitForURL('**/panduan');
	});

	test('blocks kandidat-karyawan from unassigned CFIT route', async ({ page }) => {
		await completePanduan(page);
		await loginWithServerCaptcha(
			page,
			DEMO_ACCOUNTS.kandidatKaryawan.username,
			DEMO_ACCOUNTS.kandidatKaryawan.password
		);

		await page.goto('/tes/cfit');
		await page.waitForURL((url) => url.pathname === '/');
		await expect(page.getByText('Dimas Wijaya').first()).toBeVisible();
	});
});

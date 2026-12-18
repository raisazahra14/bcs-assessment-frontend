import { expect, type Page } from '@playwright/test';
import {
	expireCfitSubtestInDb,
	expireTestAttemptInDb,
	setCaptchaChallengeCode
} from './db';

export const DEMO_ACCOUNTS = {
	karyawan: {
		username: 'raka.pratama@bcs-logistics.co.id',
		password: 'bcs-assessment-2026',
		code: 'BCS-EMP-2026-112',
		name: 'Raka Pratama',
		label: 'Karyawan (Internal)',
		tests: ['kraepelin', 'papi', 'cfit'] as const
	},
	kandidatKaryawan: {
		username: 'dimas.wijaya@email.com',
		password: 'bcs-assessment-2026',
		code: 'BCS-KND-2026-084',
		name: 'Dimas Wijaya',
		label: 'Kandidat — Karyawan',
		tests: ['kraepelin', 'papi', 'tiu', 'tbc'] as const
	},
	kandidatMagang: {
		username: 'nadia.putri@kampus.ac.id',
		password: 'bcs-assessment-2026',
		code: 'BCS-MGG-2026-019',
		name: 'Nadia Putri',
		label: 'Kandidat — Magang',
		tests: ['kraepelin', 'papi', 'cfit'] as const
	}
};

export async function completePanduan(page: Page): Promise<void> {
	await page.goto('/');
	await page.waitForURL('**/panduan');
	await page.waitForLoadState('networkidle');
	await expect(page.getByRole('heading', { name: /Panduan & Persetujuan/i })).toBeVisible();

	await expect(async () => {
		await page.locator('#tab-panduan').click();
		await expect(page.locator('#panel-panduan')).toBeVisible({ timeout: 500 });
	}).toPass();

	await page.getByRole('checkbox').check();

	const captchaResPromise = page.waitForResponse(
		(res) => res.url().includes('/api/auth/captcha') && res.request().method() === 'GET'
	);
	await page.getByRole('button', { name: /Setuju dan Lanjutkan/i }).click();
	await page.waitForURL('**/login');

	const captchaRes = await captchaResPromise;
	expect(captchaRes.status()).toBe(200);
	const body = (await captchaRes.json()) as { challengeId: string; imageSvg?: string };
	expect(body.challengeId).toBeTruthy();
	expect(body.imageSvg).toContain('<svg');
}

export async function loginWithServerCaptcha(
	page: Page,
	username: string,
	password: string,
	options: {
		captchaCode?: string;
		wrongCaptcha?: boolean;
		expectedStatus?: number;
	} = {}
): Promise<void> {
	const code = options.wrongCaptcha ? '000000' : (options.captchaCode ?? '654321');
	const expectedStatus = options.expectedStatus ?? 200;

	const refreshBtn = page.getByRole('button', { name: 'Muat ulang captcha' });
	const [captchaRes] = await Promise.all([
		page.waitForResponse(
			(res) => res.url().includes('/api/auth/captcha') && res.request().method() === 'GET'
		),
		refreshBtn.click()
	]);
	expect(captchaRes.status()).toBe(200);
	const captchaDto = (await captchaRes.json()) as { challengeId: string; imageSvg?: string };
	expect(captchaDto.challengeId).toBeTruthy();
	expect(captchaDto.imageSvg).toContain('<svg');

	if (!options.wrongCaptcha) {
		setCaptchaChallengeCode(captchaDto.challengeId, code);
	}

	await page.locator('#username').fill(username);
	await page.locator('#password').fill(password);
	await page.getByLabel('Captcha', { exact: true }).fill(code);

	const [loginRes] = await Promise.all([
		page.waitForResponse(
			(res) => res.url().includes('/api/auth/login') && res.request().method() === 'POST'
		),
		page.getByRole('button', { name: /Masuk ke Asesmen/i }).click()
	]);

	expect(loginRes.status()).toBe(expectedStatus);
	if (expectedStatus === 200) {
		await page.waitForURL((url) => url.pathname === '/');
		await expect(page.getByRole('heading', { name: /Selamat Datang/i })).toBeVisible();
	}
}

export async function assertAllVisibleMediaImagesLoaded(
	page: Page,
	prefix = '/api/media/'
): Promise<number> {
	const imgs = page.locator(`img[src^="${prefix}"]`);
	await expect(imgs.first()).toBeVisible();
	const count = await imgs.count();
	expect(count).toBeGreaterThan(0);

	for (let i = 0; i < count; i++) {
		const img = imgs.nth(i);
		await expect(img).toBeVisible();
		await expect
			.poll(async () =>
				img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)
			)
			.toBe(true);
	}
	return count;
}

export async function completeKraepelin(page: Page): Promise<void> {
	const [bankRes] = await Promise.all([
		page.waitForResponse(
			(res) => res.url().includes('/api/tests/kraepelin') && res.request().method() === 'GET'
		),
		page.goto('/tes/kraepelin')
	]);
	expect(bankRes.status()).toBe(200);

	await page.getByRole('button', { name: /Mulai Tes Performance/i }).click();
	await expect(page.getByRole('button', { name: 'Selesaikan' })).toBeVisible();

	for (const digit of ['1', '2', '3', '4']) {
		await page.keyboard.press(digit);
	}

	await page.getByRole('button', { name: 'Selesaikan' }).click();
	const [submitRes] = await Promise.all([
		page.waitForResponse(
			(res) =>
				res.url().includes('/api/tests/kraepelin/submit') && res.request().method() === 'POST'
		),
		page.getByRole('button', { name: 'Ya, Selesaikan' }).click()
	]);
	expect(submitRes.status()).toBe(200);

	await expect(page.getByText('Modul Selesai & Terkunci')).toBeVisible();
	await page.getByRole('link', { name: 'Kembali ke Dashboard Asesmen' }).click();
	await page.waitForURL((url) => url.pathname === '/');
}

export async function completePapi(page: Page): Promise<void> {
	const [pkgRes] = await Promise.all([
		page.waitForResponse(
			(res) => res.url().includes('/api/tests/papi') && res.request().method() === 'GET'
		),
		page.goto('/tes/papi')
	]);
	expect(pkgRes.status()).toBe(200);

	await page.getByRole('button', { name: /Mulai Tes Personality/i }).click();
	await expect(page.getByRole('button', { name: 'Selesaikan' })).toBeVisible();

	await page.keyboard.press('KeyA');
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('KeyB');
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('KeyA');

	await page.getByRole('button', { name: 'Selesaikan' }).click();
	const [submitRes] = await Promise.all([
		page.waitForResponse(
			(res) => res.url().includes('/api/tests/papi/submit') && res.request().method() === 'POST'
		),
		page.getByRole('button', { name: 'Ya, Selesaikan' }).click()
	]);
	expect(submitRes.status()).toBe(200);

	await expect(page.getByText('Modul Selesai & Terkunci')).toBeVisible();
	await page.getByRole('link', { name: 'Kembali ke Dashboard Asesmen' }).click();
	await page.waitForURL((url) => url.pathname === '/');
}

export async function completeCfitWithStartVerification(
	page: Page,
	options: { testAutoAdvanceSubtest1?: boolean; username?: string } = {}
): Promise<void> {
	const [pkgRes] = await Promise.all([
		page.waitForResponse(
			(res) => res.url().includes('/api/tests/cfit') && res.request().method() === 'GET'
		),
		page.goto('/tes/cfit')
	]);
	expect(pkgRes.status()).toBe(200);
	const pkgBody = (await pkgRes.json()) as {
		expiresAt: string | null;
		subtestExpiresAt: (string | null)[];
	};
	expect(pkgBody.expiresAt).toBeNull();
	expect(pkgBody.subtestExpiresAt).toEqual([null, null, null, null]);

	await page.getByRole('button', { name: /Mulai Tes Cognitive/i }).click();
	await expect(page.getByRole('heading', { name: /Pahami Contoh & Coba Latihan Subtest 1/i })).toBeVisible();

	const [startSub1Res] = await Promise.all([
		page.waitForResponse(
			(res) => res.url().includes('/api/tests/cfit/start') && res.request().method() === 'POST'
		),
		page.getByRole('button', { name: 'Mulai Subtest 1' }).click()
	]);
	expect(startSub1Res.status()).toBe(200);
	const startSub1Payload = startSub1Res.request().postDataJSON() as { subtestId?: number };
	expect(startSub1Payload.subtestId).toBe(0);
	const startSub1Dto = (await startSub1Res.json()) as {
		expiresAt: string | null;
		subtestExpiresAt: (string | null)[];
	};
	expect(startSub1Dto.expiresAt).toBeTruthy();
	expect(startSub1Dto.subtestExpiresAt[0]).toBeTruthy();
	expect(startSub1Dto.subtestExpiresAt[1]).toBeNull();

	// Critical regression check: Subtest 1 core question MUST appear (must NOT skip straight to Subtest 2)
	await expect(page.getByRole('heading', { name: 'Soal Nomor 1 (Subtest 1)' })).toBeVisible();
	await assertAllVisibleMediaImagesLoaded(page, '/api/media/cfit/');

	await page.getByRole('button', { name: 'A', exact: true }).click();

	if (options.testAutoAdvanceSubtest1 && options.username) {
		expireCfitSubtestInDb(options.username, 0, 60);
		page.once('dialog', (dialog) => dialog.accept());
		const [reloadPkgRes] = await Promise.all([
			page.waitForResponse(
				(res) => res.url().includes('/api/tests/cfit') && res.request().method() === 'GET'
			),
			page.reload()
		]);
		expect(reloadPkgRes.status()).toBe(200);
		const reloadedPkg = (await reloadPkgRes.json()) as {
			serverNow: string;
			subtestExpiresAt: (string | null)[];
		};
		expect(Date.parse(reloadedPkg.subtestExpiresAt[0]!)).toBeLessThan(
			Date.parse(reloadedPkg.serverNow)
		);

		await expect(
			page.getByRole('heading', { name: /Pahami Contoh & Coba Latihan Subtest 2/i })
		).toBeVisible();

		const [startSub2Res] = await Promise.all([
			page.waitForResponse(
				(res) => res.url().includes('/api/tests/cfit/start') && res.request().method() === 'POST'
			),
			page.getByRole('button', { name: 'Mulai Subtest 2' }).click()
		]);
		expect(startSub2Res.status()).toBe(200);
		const startSub2Payload = startSub2Res.request().postDataJSON() as { subtestId?: number };
		expect(startSub2Payload.subtestId).toBe(1);
		const startSub2Dto = (await startSub2Res.json()) as {
			subtestExpiresAt: (string | null)[];
		};
		expect(startSub2Dto.subtestExpiresAt[1]).toBeTruthy();

		await expect(page.getByRole('heading', { name: 'Soal Nomor 1 (Subtest 2)' })).toBeVisible();
		await assertAllVisibleMediaImagesLoaded(page, '/api/media/cfit/');
		await page.getByRole('button', { name: 'A', exact: true }).click();
		await page.getByRole('button', { name: 'B', exact: true }).click();
	}

	await page.getByRole('button', { name: 'Selesaikan' }).click();
	const [submitRes] = await Promise.all([
		page.waitForResponse(
			(res) => res.url().includes('/api/tests/cfit/submit') && res.request().method() === 'POST'
		),
		page.getByRole('button', { name: 'Ya, Selesaikan' }).click()
	]);
	expect(submitRes.status()).toBe(200);

	await expect(page.getByText('Modul Selesai & Terkunci')).toBeVisible();
	await page.getByRole('link', { name: 'Kembali ke Dashboard Asesmen' }).click();
	await page.waitForURL((url) => url.pathname === '/');
}

export async function completeTiuWithStartVerification(
	page: Page,
	options: { testTimeoutAutoSubmit?: boolean; username?: string } = {}
): Promise<void> {
	const [pkgRes] = await Promise.all([
		page.waitForResponse(
			(res) => res.url().includes('/api/tests/tiu') && res.request().method() === 'GET'
		),
		page.goto('/tes/tiu')
	]);
	expect(pkgRes.status()).toBe(200);
	const pkgBody = (await pkgRes.json()) as { expiresAt: string | null };
	expect(pkgBody.expiresAt).toBeNull();

	await page.getByRole('button', { name: /Mulai Tes Cognitive/i }).click();
	await expect(page.getByRole('heading', { name: /Pahami Contoh & Coba Latihan/i })).toBeVisible();

	const [startRes] = await Promise.all([
		page.waitForResponse(
			(res) => res.url().includes('/api/tests/tiu/start') && res.request().method() === 'POST'
		),
		page.getByRole('button', { name: 'Mulai Tes' }).click()
	]);
	expect(startRes.status()).toBe(200);
	const startDto = (await startRes.json()) as { expiresAt: string | null };
	expect(startDto.expiresAt).toBeTruthy();

	await expect(page.getByRole('button', { name: 'Selesaikan' })).toBeVisible();
	await assertAllVisibleMediaImagesLoaded(page, '/api/media/tiu/');

	await page.keyboard.press('KeyA');
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('KeyB');

	if (options.testTimeoutAutoSubmit && options.username) {
		expireTestAttemptInDb(options.username, 'tiu', 15);
		page.once('dialog', (dialog) => dialog.accept());
		const [autoSubmitRes] = await Promise.all([
			page.waitForResponse(
				(res) => res.url().includes('/api/tests/tiu/submit') && res.request().method() === 'POST'
			),
			page.reload()
		]);
		expect(autoSubmitRes.status()).toBe(200);
	} else {
		await page.getByRole('button', { name: 'Selesaikan' }).click();
		const [submitRes] = await Promise.all([
			page.waitForResponse(
				(res) => res.url().includes('/api/tests/tiu/submit') && res.request().method() === 'POST'
			),
			page.getByRole('button', { name: 'Ya, Selesaikan' }).click()
		]);
		expect(submitRes.status()).toBe(200);
	}

	await expect(page.getByText('Modul Selesai & Terkunci')).toBeVisible();
	await page.getByRole('link', { name: 'Kembali ke Dashboard Asesmen' }).click();
	await page.waitForURL((url) => url.pathname === '/');
}

export async function completeTbc(page: Page): Promise<void> {
	const [pkgRes] = await Promise.all([
		page.waitForResponse(
			(res) => res.url().includes('/api/tests/tbc') && res.request().method() === 'GET'
		),
		page.goto('/tes/tbc')
	]);
	expect(pkgRes.status()).toBe(200);

	await page.getByRole('button', { name: /Mulai Tes Kompetensi/i }).click();
	await expect(page.getByRole('button', { name: 'Selesaikan' })).toBeVisible();

	await page.keyboard.press('KeyA');
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('KeyB');
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('KeyC');

	await page.getByRole('button', { name: 'Selesaikan' }).click();
	const [submitRes] = await Promise.all([
		page.waitForResponse(
			(res) => res.url().includes('/api/tests/tbc/submit') && res.request().method() === 'POST'
		),
		page.getByRole('button', { name: 'Ya, Selesaikan' }).click()
	]);
	expect(submitRes.status()).toBe(200);

	await expect(page.getByText('Modul Selesai & Terkunci')).toBeVisible();
	await page.getByRole('link', { name: 'Kembali ke Dashboard Asesmen' }).click();
	await page.waitForURL((url) => url.pathname === '/');
}

export async function finalizeAssessmentOnDashboard(
	page: Page,
	expectedModuleCount: number
): Promise<string> {
	await expect(page.getByText(`${expectedModuleCount} / ${expectedModuleCount} Tes Selesai`)).toBeVisible();

	const [finalizeRes] = await Promise.all([
		page.waitForResponse(
			(res) => res.url().includes('/api/assessment/finalize') && res.request().method() === 'POST'
		),
		page.getByRole('button', { name: 'Kirim Hasil Asesmen' }).click()
	]);
	expect(finalizeRes.status()).toBe(200);
	const dto = (await finalizeRes.json()) as {
		receiptId: string;
		completedTests: string[];
	};
	expect(dto.receiptId).toMatch(/^BCS-ASM-\d{4}-\d{4}$/);
	expect(dto.completedTests).toHaveLength(expectedModuleCount);

	const dialog = page.getByRole('dialog');
	await expect(dialog).toBeVisible();
	await expect(dialog.getByRole('heading', { name: 'Asesmen Berhasil Dikirim!' })).toBeVisible();
	await expect(dialog.getByText(dto.receiptId)).toBeVisible();
	await expect(dialog.getByText(`${expectedModuleCount} Modul`)).toBeVisible();

	await dialog.getByRole('button', { name: 'Tutup Ringkasan' }).click();
	await expect(page.getByText('Asesmen Terkirim & Terkunci')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Tes Terkunci' }).first()).toBeVisible();

	return dto.receiptId;
}

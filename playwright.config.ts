import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:5175';
const backendDir = process.env.E2E_BACKEND_DIR || 'D:\\Backend assessment';

export default defineConfig({
	testDir: './e2e',
	fullyParallel: false,
	workers: 1,
	retries: 0,
	timeout: 90_000,
	expect: {
		timeout: 15_000
	},
	reporter: [['list'], ['html', { open: 'never' }]],
	use: {
		baseURL,
		trace: 'on-first-retry',
		screenshot: 'only-on-failure',
		video: 'retain-on-failure'
	},
	projects: [
		{
			name: 'chromium',
			use: { ...devices['Desktop Chrome'] }
		}
	],
	webServer: [
		{
			command: 'php artisan serve --host=127.0.0.1 --port=8080',
			cwd: backendDir,
			url: 'http://127.0.0.1:8080/api/auth/captcha',
			reuseExistingServer: true,
			timeout: 60_000
		},
		{
			command: 'npm run dev',
			url: `${baseURL}/panduan`,
			reuseExistingServer: true,
			timeout: 60_000
		}
	]
});

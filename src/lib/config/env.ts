export type CaptchaProvider = 'mock' | 'server' | 'turnstile';

export const API_BASE_URL: string = (import.meta.env.VITE_API_BASE_URL ?? '')
	.trim()
	.replace(/\/+$/, '');

export const USE_MOCK_API: boolean = __BCS_USE_MOCK_API__;

export const ENABLE_DEV_HELPERS: boolean = __BCS_ENABLE_DEV_HELPERS__;

export const CAPTCHA_PROVIDER: CaptchaProvider = USE_MOCK_API
	? 'mock'
	: import.meta.env.VITE_CAPTCHA_PROVIDER === 'turnstile'
		? 'turnstile'
		: 'server';

export const TURNSTILE_SITE_KEY: string = (import.meta.env.VITE_TURNSTILE_SITE_KEY ?? '').trim();

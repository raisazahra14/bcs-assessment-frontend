<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import SafeSvg from '$lib/components/SafeSvg.svelte';
	import { CAPTCHA_PROVIDER, ENABLE_DEV_HELPERS, TURNSTILE_SITE_KEY } from '$lib/config/env';
	import { assessmentApi } from '$lib/services/assessmentApi';
	import { theme } from '$lib/theme.svelte';
	import { assessment } from '$lib/stores/assessment.svelte';
	import type { CaptchaChallengeDto, ParticipantType } from '$lib/types/assessment';

	interface DemoAccountOption {
		type: ParticipantType;
		label: string;
		username: string;
		password: string;
	}

	interface TurnstileApi {
		render: (
			container: HTMLElement,
			options: {
				sitekey: string;
				callback: (token: string) => void;
				'expired-callback'?: () => void;
				'error-callback'?: () => void;
			}
		) => string;
		reset: (widgetId?: string) => void;
	}

	let username = $state('');
	let password = $state('');
	let captchaInput = $state('');
	let captchaChallenge = $state<CaptchaChallengeDto | null>(null);
	let captchaLoading = $state(false);
	let demoAccounts = $state<DemoAccountOption[]>([]);
	let selectedDemoType = $state<ParticipantType | undefined>(undefined);
	let showPassword = $state(false);
	let errorMsg = $state('');
	let isSubmitting = $state(false);
	let turnstileEl = $state<HTMLElement | null>(null);
	let turnstileWidgetId = $state<string | null>(null);
	const activeErrorMsg = $derived(errorMsg || assessment.authErrorNotice || '');

	function getTurnstile(): TurnstileApi | undefined {
		return (globalThis as unknown as { turnstile?: TurnstileApi }).turnstile;
	}

	async function mountTurnstileWidget() {
		if (!TURNSTILE_SITE_KEY || typeof document === 'undefined') return;
		if (!getTurnstile()) {
			await new Promise<void>((resolve, reject) => {
				const existing = document.querySelector<HTMLScriptElement>(
					'script[data-bcs-turnstile="true"]'
				);
				if (existing) {
					existing.addEventListener('load', () => resolve(), { once: true });
					existing.addEventListener('error', () => reject(new Error('Gagal memuat Turnstile')), {
						once: true
					});
					return;
				}
				const script = document.createElement('script');
				script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
				script.async = true;
				script.defer = true;
				script.dataset.bcsTurnstile = 'true';
				script.onload = () => resolve();
				script.onerror = () => reject(new Error('Gagal memuat Turnstile.'));
				document.head.appendChild(script);
			});
		}

		const api = getTurnstile();
		if (!api || !turnstileEl) return;
		if (turnstileWidgetId) {
			api.reset(turnstileWidgetId);
			return;
		}
		turnstileWidgetId = api.render(turnstileEl, {
			sitekey: TURNSTILE_SITE_KEY,
			callback: (token) => {
				captchaInput = token;
			},
			'expired-callback': () => {
				captchaInput = '';
			},
			'error-callback': () => {
				captchaInput = '';
			}
		});
	}

	async function refreshCaptcha() {
		captchaInput = '';
		if (CAPTCHA_PROVIDER === 'turnstile' && TURNSTILE_SITE_KEY) {
			captchaChallenge = { challengeId: 'turnstile', mode: 'turnstile' };
			try {
				await mountTurnstileWidget();
			} catch (err) {
				errorMsg = err instanceof Error ? err.message : 'Gagal memuat verifikasi Turnstile.';
			}
			return;
		}

		captchaLoading = true;
		try {
			captchaChallenge = await assessmentApi.getCaptchaChallenge();
		} catch (err) {
			captchaChallenge = null;
			errorMsg = err instanceof Error ? err.message : 'Gagal memuat tantangan captcha.';
		} finally {
			captchaLoading = false;
		}
	}

	onMount(() => {
		void refreshCaptcha();
		if (__BCS_ENABLE_DEV_HELPERS__) {
			void import('$lib/data/participants').then((mod) => {
				demoAccounts = mod.DEMO_ACCOUNTS;
			});
		}
	});

	function fillDemoCredentials(type: ParticipantType) {
		if (!ENABLE_DEV_HELPERS) return;
		const account = demoAccounts.find((a) => a.type === type);
		if (!account) return;
		username = account.username;
		password = account.password;
		selectedDemoType = account.type;
		errorMsg = '';
		assessment.clearAuthErrorNotice();
	}

	async function handleSubmit(e: Event) {
		e.preventDefault();
		if (isSubmitting) return;
		errorMsg = '';
		assessment.clearSessionExpiredNotice();
		assessment.clearAuthErrorNotice();

		if (!username.trim() || !password.trim()) {
			errorMsg = 'Username dan kata sandi wajib diisi.';
			return;
		}

		if (!captchaInput.trim()) {
			errorMsg = 'Silakan selesaikan verifikasi captcha terlebih dahulu.';
			return;
		}

		const preCheck = assessment.checkAccountCanLogin(
			username,
			ENABLE_DEV_HELPERS ? selectedDemoType : undefined
		);
		if (!preCheck.allowed) {
			errorMsg = preCheck.message ?? 'Akun Anda tidak dapat login kembali.';
			void refreshCaptcha();
			return;
		}

		isSubmitting = true;
		try {
			const res = await assessmentApi.login({
				username,
				password,
				participantTypeHint: ENABLE_DEV_HELPERS ? selectedDemoType : undefined,
				captchaToken: captchaInput.trim(),
				captchaChallengeId: captchaChallenge?.challengeId
			});
			const postCheck = assessment.checkAccountCanLogin(res.username, res.participantType);
			if (!postCheck.allowed) {
				void assessmentApi.logout().catch(() => {});
				errorMsg = postCheck.message ?? 'Akun Anda tidak dapat login kembali.';
				void refreshCaptcha();
				return;
			}
			assessment.hydrateFromLogin(res);
			goto('/', { replaceState: true });
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Gagal memverifikasi akun.';
			void refreshCaptcha();
		} finally {
			isSubmitting = false;
		}
	}
</script>

<svelte:head>
	<title>Masuk | BCS Assessment Portal</title>
</svelte:head>

<div class="w-full min-h-screen flex items-center justify-center p-4 bg-slate-100 dark:bg-slate-950 relative overflow-hidden transition-colors duration-200">
	<!-- Theme Toggle Button in corner -->
	<div class="absolute top-4 right-4 z-20">
		<button
			type="button"
			onclick={() => theme.toggle()}
			class="p-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-white shadow-sm transition-all cursor-pointer"
			title="Ganti Tema (Light / Dark)"
			aria-label="Ganti tema tampilan"
		>
			<span class="material-symbols-outlined text-lg hidden dark:block">light_mode</span>
			<span class="material-symbols-outlined text-lg block dark:hidden">dark_mode</span>
		</button>
	</div>

	<!-- Background glow circles -->
	<div class="absolute -top-40 -left-40 w-96 h-96 bg-indigo-500/10 dark:bg-indigo-600/20 rounded-full blur-3xl pointer-events-none"></div>
	<div class="absolute -bottom-40 -right-40 w-96 h-96 bg-purple-500/10 dark:bg-purple-600/20 rounded-full blur-3xl pointer-events-none"></div>

	<div class="w-full max-w-md bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-2xl relative z-10 space-y-6">
		<!-- Brand Header -->
		<div class="text-center space-y-2.5">
			<div class="inline-flex items-center justify-center px-4 py-2 rounded-2xl bg-slate-50 dark:bg-white border border-slate-200 dark:border-slate-700 shadow-sm mx-auto">
				<img src="/bcs-logo.png" alt="BCS Logistics" class="h-8 w-auto object-contain" />
			</div>
			<h1 class="text-2xl font-black text-slate-900 dark:text-white tracking-tight">BCS Assessment</h1>
			<p class="text-xs text-slate-500 dark:text-slate-400 font-medium max-w-xs mx-auto">
				Masuk menggunakan akun asesmen terdaftar PT Buana Centra Swakarsa.
			</p>
		</div>

		{#if assessment.sessionExpiredNotice}
			{@const notice = assessment.sessionExpiredNotice}
			<div
				role="alert"
				class="p-3.5 rounded-2xl border text-xs font-semibold flex items-start gap-2.5 {notice.locked
					? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-300'
					: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-500/40 text-amber-800 dark:text-amber-200'}"
			>
				<span
					class="material-symbols-outlined text-lg shrink-0 mt-0.5 {notice.locked
						? 'text-rose-500 dark:text-rose-400'
						: 'text-amber-500 dark:text-amber-400'}"
				>
					schedule
				</span>
				<div class="flex-1 space-y-1">
					<p class="font-black">Sesi Asesmen Berakhir (Batas 2 Jam)</p>
					<p class="leading-relaxed">{notice.message}</p>
				</div>
				<button
					type="button"
					onclick={() => assessment.clearSessionExpiredNotice()}
					aria-label="Tutup pemberitahuan sesi berakhir"
					class="p-0.5 rounded-lg opacity-70 hover:opacity-100 cursor-pointer shrink-0"
				>
					<span class="material-symbols-outlined text-base">close</span>
				</button>
			</div>
		{/if}

		{#if activeErrorMsg}
			<div
				role="alert"
				class="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2.5"
			>
				<span class="material-symbols-outlined text-lg text-rose-500 dark:text-rose-400 shrink-0">error</span>
				<span>{activeErrorMsg}</span>
			</div>
		{/if}

		<!-- Account Login Guide -->
		<div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
			<div class="flex items-start gap-2">
				<span class="material-symbols-outlined text-base text-indigo-500 dark:text-indigo-400 mt-0.5 shrink-0">badge</span>
				<p>
					<strong class="text-slate-800 dark:text-slate-100">Karyawan Internal:</strong>
					masuk menggunakan <strong class="text-slate-800 dark:text-slate-100">email &amp; kata sandi akun Presensi / BCS Academy</strong>.
				</p>
			</div>
			<div class="flex items-start gap-2">
				<span class="material-symbols-outlined text-base text-purple-500 dark:text-purple-400 mt-0.5 shrink-0">person_check</span>
				<p>
					<strong class="text-slate-800 dark:text-slate-100">Kandidat Eksternal:</strong>
					masuk menggunakan <strong class="text-slate-800 dark:text-slate-100">akun yang diberikan oleh Tim HR</strong>.
				</p>
			</div>
		</div>

		<!-- Login Form -->
		<form onsubmit={handleSubmit} class="space-y-4">
			<!-- Username -->
			<div>
				<label for="username" class="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
					Email Presensi / Username Akun
				</label>
				<div class="relative">
					<span class="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 text-lg">person</span>
					<input
						id="username"
						type="text"
						bind:value={username}
						oninput={() => {
							selectedDemoType = undefined;
							assessment.clearAuthErrorNotice();
						}}
						required
						autocomplete="username"
						placeholder="nama@bcs-logistics.co.id atau username HR"
						class="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 focus:border-indigo-500 rounded-2xl py-3 pl-11 pr-4 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all font-medium"
					/>
				</div>
			</div>

			<!-- Password -->
			<div>
				<label for="password" class="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
					Kata Sandi
				</label>
				<div class="relative">
					<span class="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 text-lg">lock</span>
					<input
						id="password"
						type={showPassword ? 'text' : 'password'}
						bind:value={password}
						oninput={() => assessment.clearAuthErrorNotice()}
						required
						autocomplete="current-password"
						placeholder="Masukkan kata sandi akun Anda"
						class="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 focus:border-indigo-500 rounded-2xl py-3 pl-11 pr-11 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all font-medium"
					/>
					<button
						type="button"
						onclick={() => (showPassword = !showPassword)}
						class="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 focus:outline-none cursor-pointer"
						tabindex="-1"
						title={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
					>
						<span class="material-symbols-outlined text-lg block">
							{showPassword ? 'visibility_off' : 'visibility'}
						</span>
					</button>
				</div>
			</div>

			<!-- Captcha Box -->
			<div class="space-y-2 pt-1">
				<span class="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
					Verifikasi Captcha
				</span>
				{#if CAPTCHA_PROVIDER === 'turnstile' && TURNSTILE_SITE_KEY}
					<div class="rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-3 flex items-center justify-center min-h-[72px]">
						<div bind:this={turnstileEl}></div>
					</div>
				{:else}
					<div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
						<div class="relative h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center select-none overflow-hidden pr-7">
							{#if captchaLoading}
								<span class="material-symbols-outlined text-lg animate-spin text-indigo-500">progress_activity</span>
							{:else if captchaChallenge?.imageSvg}
								<div class="w-full h-full flex items-center justify-center pointer-events-none">
									<SafeSvg svg={captchaChallenge.imageSvg} />
								</div>
							{:else if captchaChallenge?.imageUrl}
								<img
									src={captchaChallenge.imageUrl}
									alt="Gambar kode captcha"
									class="w-full h-full object-contain pointer-events-none"
								/>
							{/if}
							<button
								type="button"
								onclick={() => void refreshCaptcha()}
								aria-label="Muat ulang captcha"
								title="Muat ulang captcha"
								class="absolute right-2 top-1/2 -translate-y-1/2 z-10 p-1 rounded-lg text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 cursor-pointer"
							>
								<span class="material-symbols-outlined text-lg block">refresh</span>
							</button>
						</div>

						<input
							type="text"
							bind:value={captchaInput}
							required
							placeholder="Ketik 6 digit"
							aria-label="Captcha"
							class="w-full h-12 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 focus:border-indigo-500 rounded-2xl px-4 text-center font-mono text-sm font-bold text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
						/>
					</div>
				{/if}
			</div>

			<!-- Action Buttons -->
			<div class="flex items-center gap-3 pt-2">
				<a
					href="/panduan"
					class="px-4 py-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
				>
					<span class="material-symbols-outlined text-base">arrow_back</span>
					<span>Panduan</span>
				</a>

				<button
					type="submit"
					disabled={isSubmitting}
					class="flex-1 py-3.5 px-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:opacity-70 disabled:cursor-not-allowed text-white rounded-2xl font-black text-sm shadow-lg shadow-indigo-600/30 hover:shadow-indigo-600/50 transition-all cursor-pointer active:scale-98 flex items-center justify-center gap-2"
				>
					{#if isSubmitting}
						<span class="material-symbols-outlined text-lg animate-spin">progress_activity</span>
						<span>Memverifikasi...</span>
					{:else}
						<span>Masuk ke Asesmen</span>
						<span class="material-symbols-outlined text-lg">arrow_forward</span>
					{/if}
				</button>
			</div>
		</form>

		<!-- Demo Credential Helper (Dev + Mock Only) -->
		{#if ENABLE_DEV_HELPERS && demoAccounts.length > 0}
			<div class="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
				<div class="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-800/50 space-y-2.5">
					<div class="flex items-start gap-2.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
						<span class="material-symbols-outlined text-indigo-500 dark:text-indigo-400 text-base mt-0.5 shrink-0">info</span>
						<div>
							<p class="font-bold text-slate-800 dark:text-slate-100">Mode Simulasi Frontend (1 Akun = 1 Peserta)</p>
							<p class="mt-0.5">Pilih salah satu akun personal berikut lalu ketik kode captcha di atas.</p>
						</div>
					</div>
					<div class="flex flex-wrap items-center gap-1.5 pl-6">
						{#each demoAccounts as acc}
							{@const isSelected = selectedDemoType === acc.type}
							<button
								type="button"
								onclick={() => fillDemoCredentials(acc.type)}
								class="px-2.5 py-1.5 rounded-xl text-[10px] font-bold transition-all cursor-pointer border {isSelected ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs' : 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-700/60 hover:bg-indigo-600 hover:text-white hover:border-indigo-600'}"
							>
								{acc.label}
							</button>
						{/each}
					</div>
				</div>
			</div>
		{/if}
	</div>
</div>

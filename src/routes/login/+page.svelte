<script lang="ts">
	import { goto } from '$app/navigation';
	import { DEMO_ACCOUNTS } from '$lib/data/participants';
	import { theme } from '$lib/theme.svelte';
	import { assessment } from '$lib/stores/assessment.svelte';
	import type { ParticipantType } from '$lib/types/assessment';

	let username = $state('');
	let password = $state('');
	let captchaInput = $state('');
	let captchaCode = $state('585138');
	let selectedDemoType = $state<ParticipantType | undefined>(undefined);
	let showPassword = $state(false);
	let errorMsg = $state('');
	let isSubmitting = $state(false);

	function refreshCaptcha() {
		captchaCode = String(Math.floor(100000 + Math.random() * 900000));
		captchaInput = '';
	}

	function fillDemoCredentials(type: ParticipantType) {
		const account = DEMO_ACCOUNTS.find((a) => a.type === type);
		if (!account) return;
		username = account.username;
		password = account.password;
		captchaInput = captchaCode;
		selectedDemoType = account.type;
		errorMsg = '';
	}

	function handleSubmit(e: Event) {
		e.preventDefault();
		errorMsg = '';

		if (!username.trim() || !password.trim()) {
			errorMsg = 'Username dan kata sandi wajib diisi.';
			return;
		}

		if (captchaInput.trim() !== captchaCode) {
			errorMsg = 'Kode Captcha tidak sesuai. Silakan periksa dan coba kembali.';
			refreshCaptcha();
			return;
		}

		isSubmitting = true;
		setTimeout(() => {
			assessment.agreeGuidelines();
			assessment.login(username, selectedDemoType);
			isSubmitting = false;
			goto('/', { replaceState: true });
		}, 350);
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

		{#if errorMsg}
			<div class="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2.5">
				<span class="material-symbols-outlined text-lg text-rose-500 dark:text-rose-400">error</span>
				<span>{errorMsg}</span>
			</div>
		{/if}

		<!-- Login Form -->
		<form onsubmit={handleSubmit} class="space-y-4">
			<!-- Username -->
			<div>
				<label for="username" class="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
					Username / Email Undangan
				</label>
				<div class="relative">
					<span class="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 text-lg">person</span>
					<input
						id="username"
						type="text"
						bind:value={username}
						oninput={() => (selectedDemoType = undefined)}
						required
						autocomplete="username"
						placeholder="nama.kandidat@email.com"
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
						required
						autocomplete="current-password"
						placeholder="Masukkan kata sandi asesmen"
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
				<div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
					<div class="relative h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center select-none overflow-hidden">
						<svg class="absolute inset-0 w-full h-full pointer-events-none opacity-45" viewBox="0 0 240 64" fill="none" aria-hidden="true">
							<path d="M0 36C48 18 96 54 144 30C182 12 212 44 240 28" stroke="#6366f1" stroke-width="2" />
							<circle cx="38" cy="18" r="2.5" fill="#a855f7" />
							<circle cx="195" cy="48" r="3" fill="#6366f1" />
						</svg>
						<span class="relative z-10 font-mono text-xl font-black text-indigo-600 dark:text-indigo-400 tracking-widest italic">
							{captchaCode}
						</span>
						<button
							type="button"
							onclick={refreshCaptcha}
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

		<!-- Demo Credential Helper -->
		<div class="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
			<div class="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-800/50 space-y-2.5">
				<div class="flex items-start gap-2.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
					<span class="material-symbols-outlined text-indigo-500 dark:text-indigo-400 text-base mt-0.5 shrink-0">info</span>
					<div>
						<p class="font-bold text-slate-800 dark:text-slate-100">Mode Simulasi Frontend (1 Akun = 1 Peserta)</p>
						<p class="mt-0.5">Pilih salah satu akun personal berikut atau ketik email undangan secara manual.</p>
					</div>
				</div>
				<div class="flex flex-wrap items-center gap-1.5 pl-6">
					{#each DEMO_ACCOUNTS as acc}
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
	</div>
</div>

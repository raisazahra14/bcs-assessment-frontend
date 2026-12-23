<script lang="ts">
	import '../app.css';
	import '@fontsource/plus-jakarta-sans/400.css';
	import '@fontsource/plus-jakarta-sans/500.css';
	import '@fontsource/plus-jakarta-sans/600.css';
	import '@fontsource/plus-jakarta-sans/700.css';
	import '@fontsource/plus-jakarta-sans/800.css';
	import '@fontsource/source-code-pro/500.css';
	import '@fontsource/source-code-pro/700.css';
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { fade } from 'svelte/transition';
	import { USE_MOCK_API } from '$lib/config/env';
	import { VALID_TEST_IDS } from '$lib/config/testCatalog';
	import { theme } from '$lib/theme.svelte';
	import { assessment } from '$lib/stores/assessment.svelte';
	import {
		assessmentApi,
		setForbiddenHandler,
		setUnauthorizedHandler
	} from '$lib/services/assessmentApi';
	import { attachDialogFocusTrap, computeRemainingSeconds, startWallClockTicker } from '$lib/utils/exam';
	import type { TestId } from '$lib/types/assessment';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	const currentYear = new Date().getFullYear();

	let showLogoutModal = $state(false);
	let logoutDialogEl = $state<HTMLElement | null>(null);
	let lastHydratedServerSession: typeof data.serverSession = null;
	let lastAppliedExpiredNotice: typeof data.serverSessionExpiredNotice = null;
	let lastAppliedAuthError: typeof data.serverAuthErrorMessage = null;
	let isEndingSession = false;

	const isPanduanPage = $derived(page.url.pathname === '/panduan');
	const isLoginPage = $derived(page.url.pathname === '/login');
	const isExamPage = $derived(page.url.pathname.startsWith('/tes/'));
	const canAccessDashboard = $derived(assessment.hasAgreedGuidelines && assessment.isLoggedIn);
	const hasInProgressTest = $derived(
		assessment.activeConfig.tests.some(
			(t) => assessment.getTestProgress(t.id).status === 'in_progress'
		)
	);
	const isLockedExamRoute = $derived(
		canAccessDashboard && isExamPage && Boolean(assessment.activeSubmission)
	);
	const isBlockedUnscheduledExamRoute = $derived(
		canAccessDashboard && isExamPage && !assessment.hasSchedule
	);
	const showDashboardShell = $derived(
		canAccessDashboard && !isPanduanPage && !isLoginPage && !isExamPage
	);

	$effect(() => {
		if (!browser) return;
		if (!data.serverSession) {
			lastHydratedServerSession = null;
			return;
		}
		if (isEndingSession) {
			lastHydratedServerSession = data.serverSession;
			return;
		}
		if (data.serverSession !== lastHydratedServerSession && !assessment.sessionHydrated) {
			lastHydratedServerSession = data.serverSession;
			assessment.hydrateSession(data.serverSession);
		}
	});

	$effect(() => {
		if (!browser) return;
		const notice = data.serverSessionExpiredNotice;
		if (!notice || notice === lastAppliedExpiredNotice) return;
		lastAppliedExpiredNotice = notice;
		assessment.applyServerSessionExpiredNotice(notice);
	});

	$effect(() => {
		if (!browser) return;
		const msg = data.serverAuthErrorMessage;
		if (!msg || msg === lastAppliedAuthError) return;
		lastAppliedAuthError = msg;
		assessment.applyAuthErrorNotice(msg);
	});

	onMount(async () => {
		if (
			!USE_MOCK_API &&
			!data.serverSession &&
			!data.serverSessionExpiredNotice &&
			!assessment.sessionHydrated
		) {
			try {
				const session = await assessmentApi.getSession();
				if (session) {
					assessment.hydrateSession(session);
				} else if (assessment.isLoggedIn) {
					assessment.clearSession();
				}
			} catch {
				// Ignore transient network errors during initial session probe
			}
		}
	});

	$effect(() => {
		if (!browser || USE_MOCK_API) return;
		setUnauthorizedHandler((error) => {
			if (!assessment.isLoggedIn || isEndingSession) return;
			isEndingSession = true;
			showLogoutModal = false;
			lastHydratedServerSession = data.serverSession;
			if (error.code === 'SESSION_EXPIRED') {
				assessment.expireActiveSession({
					message: error.message,
					details: error.details
				});
			} else if (error.code === 'ACCOUNT_INACTIVE') {
				assessment.applyAuthErrorNotice(error.message);
			} else {
				assessment.clearSession({ keepGuidelines: true });
			}
			void goto('/login', { replaceState: true, invalidateAll: true }).finally(() => {
				isEndingSession = false;
			});
		});
		setForbiddenHandler((error) => {
			if (error.code !== 'NO_ASSESSMENT_SCHEDULE') return;
			assessment.markNoAssessmentSchedule(error.message);
			if (page.url.pathname !== '/') {
				void goto('/', { replaceState: true });
			}
		});
		return () => {
			setUnauthorizedHandler(null);
			setForbiddenHandler(null);
		};
	});

	$effect(() => {
		if (!browser || isEndingSession) return;
		const path = page.url.pathname;

		if (canAccessDashboard) {
			if (path === '/panduan' || path === '/login') {
				goto('/', { replaceState: true });
				return;
			}
			if (path.startsWith('/tes/')) {
				if (assessment.activeSubmission || !assessment.hasSchedule) {
					goto('/', { replaceState: true });
					return;
				}
				const slug = path.slice('/tes/'.length).split('/')[0];
				if (
					assessment.sessionHydrated &&
					VALID_TEST_IDS.has(slug as TestId) &&
					!assessment.isTestAssigned(slug as TestId)
				) {
					goto('/', { replaceState: true });
					return;
				}
			}
			return;
		}

		if (!assessment.hasAgreedGuidelines) {
			if (path !== '/panduan') {
				goto('/panduan', { replaceState: true });
			}
			return;
		}

		if (!assessment.isLoggedIn && path !== '/login' && path !== '/panduan') {
			goto('/login', { replaceState: true });
		}
	});

	$effect(() => {
		if (!showLogoutModal || !logoutDialogEl) return;
		return attachDialogFocusTrap(logoutDialogEl, () => (showLogoutModal = false));
	});

	function handleSessionExpired() {
		if (
			!assessment.isLoggedIn ||
			assessment.activeSubmission ||
			!assessment.hasSchedule ||
			isEndingSession
		) {
			return;
		}
		const notice = assessment.expireActiveSession();
		if (notice) {
			isEndingSession = true;
			showLogoutModal = false;
			lastHydratedServerSession = data.serverSession;
			if (!USE_MOCK_API) {
				void assessmentApi
					.getSession()
					.catch(() => null)
					.finally(() => {
						void assessmentApi.logout().catch(() => {});
					});
			} else {
				void assessmentApi.logout().catch(() => {});
			}
			void goto('/login', { replaceState: true, invalidateAll: true }).finally(() => {
				isEndingSession = false;
			});
		}
	}

	$effect(() => {
		if (!browser) return;
		if (
			!canAccessDashboard ||
			assessment.activeSubmission ||
			!assessment.hasSchedule ||
			assessment.sessionExpiresAt === null
		) {
			return;
		}
		const stopTicker = startWallClockTicker(
			() => assessment.sessionExpiresAt,
			() => {},
			handleSessionExpired,
			1000,
			() => assessment.getAuthoritativeNow()
		);

		function checkVisibilityExpiry() {
			if (assessment.sessionExpiresAt === null) return;
			if (computeRemainingSeconds(assessment.sessionExpiresAt, assessment.getAuthoritativeNow()) <= 0) {
				handleSessionExpired();
			}
		}

		document.addEventListener('visibilitychange', checkVisibilityExpiry);
		window.addEventListener('focus', checkVisibilityExpiry);

		return () => {
			stopTicker();
			document.removeEventListener('visibilitychange', checkVisibilityExpiry);
			window.removeEventListener('focus', checkVisibilityExpiry);
		};
	});

	function requestLogout() {
		showLogoutModal = true;
	}

	async function confirmLogout() {
		if (isEndingSession) return;
		isEndingSession = true;
		showLogoutModal = false;
		lastHydratedServerSession = data.serverSession;
		try {
			await assessmentApi.logout();
		} catch {
			// Ignore expired session or transient network errors during logout
		} finally {
			assessment.logout();
			try {
				await goto('/panduan', { replaceState: true, invalidateAll: true });
			} finally {
				isEndingSession = false;
			}
		}
	}
</script>

<div class="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col justify-between selection:bg-indigo-500 selection:text-white transition-colors duration-150">
	{#if showDashboardShell}
		<!-- TOP HEADER -->
		<header class="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 sticky top-0 z-40 px-4 md:px-8 py-3.5 shadow-xs">
			<div class="max-w-6xl mx-auto flex items-center justify-between gap-3">
				<!-- Brand -->
				<a href="/" class="flex items-center gap-3 group">
					<div class="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/20 group-hover:scale-105 transition-transform">
						<span class="material-symbols-outlined text-2xl">fact_check</span>
					</div>
					<div>
						<div class="flex items-center gap-2">
							<span class="font-extrabold text-base md:text-lg tracking-tight text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
								BCS Assessment
							</span>
							<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 uppercase tracking-widest hidden sm:inline-block">
								e-Assessment
							</span>
						</div>
						<p class="text-[11px] text-slate-500 dark:text-slate-400 font-medium">PT Buana Centra Swakarsa</p>
					</div>
				</a>

				<!-- Candidate Chip, Theme Toggle & Auth Action -->
				<div class="flex items-center gap-2 sm:gap-3">
					<button
						type="button"
						onclick={() => theme.toggle()}
						title={theme.current === 'dark' ? 'Beralih ke Mode Terang (Light Mode)' : 'Beralih ke Mode Gelap (Dark Mode)'}
						aria-label="Ganti tema tampilan"
						class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-300 flex items-center justify-center transition-all border border-slate-200 dark:border-slate-700 shadow-xs cursor-pointer"
					>
						<span class="material-symbols-outlined text-lg hidden dark:inline-block">light_mode</span>
						<span class="material-symbols-outlined text-lg inline-block dark:hidden">dark_mode</span>
					</button>

					<a
						href="/"
						class="flex items-center gap-2.5 p-1.5 pr-3 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 transition-all"
					>
						<div class="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30 flex items-center justify-center font-black text-xs">
							{assessment.candidateName[0] || 'P'}
						</div>
						<div class="hidden lg:block text-left">
							<p class="text-xs font-bold text-slate-900 dark:text-white leading-tight truncate max-w-[140px]">
								{assessment.candidateName}
							</p>
							<p class="font-mono text-[10px] text-slate-500 dark:text-slate-400 font-medium">
								{assessment.candidateCode}
							</p>
						</div>
					</a>

					<button
						type="button"
						onclick={requestLogout}
						title="Keluar dari Sesi Asesmen"
						aria-label="Keluar dari akun"
						class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 dark:hover:text-rose-400 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-colors border border-slate-200 dark:border-slate-700/80 cursor-pointer"
					>
						<span class="material-symbols-outlined text-lg">logout</span>
					</button>
				</div>
			</div>
		</header>
	{/if}

	<!-- MAIN CONTENT CANVAS -->
	<main class="flex-1 {showDashboardShell ? 'max-w-6xl w-full mx-auto p-4 md:p-8 pb-12' : 'w-full flex flex-col'}">
		{#if isLockedExamRoute}
			<div class="flex-1 flex items-center justify-center p-4 md:p-8">
				<section class="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center space-y-4 shadow-xl">
					<div class="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
						<span class="material-symbols-outlined text-3xl">lock</span>
					</div>
					<h1 class="text-lg font-black text-slate-900 dark:text-white tracking-tight">
						Asesmen Sudah Dikirim & Terkunci
					</h1>
					<p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
						Seluruh modul tes telah terkunci setelah pengiriman hasil asesmen dan tidak dapat dikerjakan ulang.
					</p>
					<a
						href="/"
						class="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md transition-all"
					>
						<span class="material-symbols-outlined text-base">dashboard</span>
						<span>Kembali ke Dashboard</span>
					</a>
				</section>
			</div>
		{:else if isBlockedUnscheduledExamRoute}
			<div class="flex-1 flex items-center justify-center p-4 md:p-8">
				<section class="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center space-y-4 shadow-xl">
					<div class="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/40 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
						<span class="material-symbols-outlined text-3xl">event_busy</span>
					</div>
					<h1 class="text-lg font-black text-slate-900 dark:text-white tracking-tight">
						Jadwal Asesmen Belum Tersedia
					</h1>
					<p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
						{assessment.scheduleMessage || 'Anda tidak memiliki jadwal assessment/psikolog.'}
					</p>
					<a
						href="/"
						class="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md transition-all"
					>
						<span class="material-symbols-outlined text-base">dashboard</span>
						<span>Kembali ke Dashboard</span>
					</a>
				</section>
			</div>
		{:else}
			{@render children()}
		{/if}
	</main>

	{#if showDashboardShell}
		<!-- DESKTOP FOOTER -->
		<footer class="border-t border-slate-200/80 dark:border-slate-800/80 bg-white/60 dark:bg-slate-900/50 py-4 px-4 md:px-8">
			<div class="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
				<p>Copyright © {currentYear} PT Buana Centra Swakarsa. All rights reserved.</p>
				<p>Helpdesk Asesmen: <a href="mailto:assessment@bcs-logistics.co.id" class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline">assessment@bcs-logistics.co.id</a></p>
			</div>
		</footer>
	{/if}
</div>

{#if showLogoutModal}
	<div
		class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
		transition:fade={{ duration: 150 }}
	>
		<button
			type="button"
			tabindex="-1"
			aria-label="Tutup dialog keluar"
			onclick={() => (showLogoutModal = false)}
			class="absolute inset-0 cursor-default"
		></button>

		<div
			bind:this={logoutDialogEl}
			role="dialog"
			aria-modal="true"
			aria-labelledby="logout-confirm-title"
			class="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5 text-center"
		>
			<div class="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/50 text-rose-600 dark:text-rose-400">
				<span class="material-symbols-outlined text-3xl">logout</span>
			</div>

			<div class="space-y-1.5">
				<h2 id="logout-confirm-title" class="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
					Keluar dari Sesi Asesmen?
				</h2>
				<p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
					{#if !assessment.hasSchedule}
						Anda akan keluar dari akun dan kembali ke halaman Panduan.
					{:else if hasInProgressTest}
						Masih ada modul tes yang sedang berjalan. Keluar dari akun akan menutup sesi aktif dan menghapus draf sementara di tab ini.
					{:else}
						Anda akan kembali ke halaman Panduan dan perlu login ulang untuk melanjutkan sesi asesmen.
					{/if}
				</p>
			</div>

			<div class="flex flex-col-reverse sm:flex-row items-center gap-2.5 pt-1">
				<button
					type="button"
					onclick={() => (showLogoutModal = false)}
					class="w-full sm:flex-1 py-2.5 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer"
				>
					Batal
				</button>
				<button
					type="button"
					onclick={confirmLogout}
					class="w-full sm:flex-1 py-2.5 px-4 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black shadow-md transition-all cursor-pointer active:scale-95"
				>
					Ya, Keluar
				</button>
			</div>
		</div>
	</div>
{/if}

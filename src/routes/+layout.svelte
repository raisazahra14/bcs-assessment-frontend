<script lang="ts">
	import '../app.css';
	import { browser } from '$app/environment';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { theme } from '$lib/theme.svelte';
	import { assessment } from '$lib/stores/assessment.svelte';

	let { children } = $props();

	const isLoginPage = $derived($page.url.pathname === '/login');
	const isExamPage = $derived($page.url.pathname.startsWith('/tes/'));
	const canAccessDashboard = $derived(assessment.hasAgreedGuidelines && assessment.isLoggedIn);

	const navItems = [
		{ href: '/', label: 'Beranda', icon: 'dashboard' },
		{ href: '/panduan', label: 'Panduan', icon: 'policy' }
	];

	const visibleNavItems = $derived(
		canAccessDashboard ? navItems : navItems.filter((item) => item.href !== '/')
	);

	$effect(() => {
		if (!browser) return;
		const path = $page.url.pathname;
		if (!assessment.hasAgreedGuidelines && path !== '/panduan') {
			goto('/panduan', { replaceState: true });
		} else if (
			assessment.hasAgreedGuidelines &&
			!assessment.isLoggedIn &&
			(path === '/' || path.startsWith('/tes/'))
		) {
			goto('/login', { replaceState: true });
		}
	});

	function handleLogout() {
		assessment.logout();
		goto('/login');
	}
</script>

<div class="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col justify-between selection:bg-indigo-500 selection:text-white transition-colors duration-150">
	{#if !isLoginPage && !isExamPage}
		<!-- TOP HEADER -->
		<header class="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 sticky top-0 z-40 px-4 md:px-8 py-3.5 shadow-xs">
			<div class="max-w-6xl mx-auto flex items-center justify-between gap-3">
				<!-- Brand -->
				<a href={canAccessDashboard ? '/' : assessment.hasAgreedGuidelines ? '/login' : '/panduan'} class="flex items-center gap-3 group">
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

				<!-- Desktop / Tablet Nav Links -->
				<nav aria-label="Navigasi utama" class="hidden md:flex items-center gap-1.5 bg-slate-100/90 dark:bg-slate-800/60 p-1 rounded-2xl border border-slate-200/80 dark:border-slate-700/60">
					{#each visibleNavItems as item}
						{@const isActive = $page.url.pathname === item.href}
						<a
							href={item.href}
							class="px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 {isActive ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700/50'}"
						>
							<span class="material-symbols-outlined text-lg">{item.icon}</span>
							<span>{item.label}</span>
						</a>
					{/each}
				</nav>

				<!-- Candidate Chip, Theme Toggle & Auth Action -->
				<div class="flex items-center gap-2 sm:gap-3">
					<button
						type="button"
						onclick={() => theme.toggle()}
						title={theme.current === 'dark' ? 'Beralih ke Mode Terang (Light Mode)' : 'Beralih ke Mode Gelap (Dark Mode)'}
						aria-label="Ganti tema tampilan"
						class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-300 flex items-center justify-center transition-all border border-slate-200 dark:border-slate-700 shadow-xs cursor-pointer"
					>
						<span class="material-symbols-outlined text-lg">
							{theme.current === 'dark' ? 'light_mode' : 'dark_mode'}
						</span>
					</button>

					{#if assessment.isLoggedIn}
						<a
							href={assessment.hasAgreedGuidelines ? '/' : '/panduan'}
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
							onclick={handleLogout}
							title="Keluar dari Sesi Asesmen"
							aria-label="Keluar dari akun"
							class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 dark:hover:text-rose-400 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-colors border border-slate-200 dark:border-slate-700/80 cursor-pointer"
						>
							<span class="material-symbols-outlined text-lg">logout</span>
						</button>
					{:else}
						<a
							href="/login"
							class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md"
						>
							Masuk
						</a>
					{/if}
				</div>
			</div>
		</header>
	{/if}

	<!-- MAIN CONTENT CANVAS -->
	<main class="flex-1 {isLoginPage || isExamPage ? 'w-full flex flex-col' : 'max-w-6xl w-full mx-auto p-4 md:p-8 pb-24 md:pb-12'}">
		{@render children()}
	</main>

	{#if !isLoginPage && !isExamPage}
		<!-- DESKTOP FOOTER -->
		<footer class="border-t border-slate-200/80 dark:border-slate-800/80 bg-white/60 dark:bg-slate-900/50 py-4 px-4 md:px-8 mb-16 md:mb-0">
			<div class="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
				<p>Copyright © 2026 PT Buana Centra Swakarsa. All rights reserved.</p>
				<p>Helpdesk Asesmen: <a href="mailto:assessment@bcs-logistics.co.id" class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline">assessment@bcs-logistics.co.id</a></p>
			</div>
		</footer>

		{#if canAccessDashboard}
			<!-- MOBILE BOTTOM NAVIGATION -->
			<nav aria-label="Navigasi seluler" class="md:hidden fixed bottom-0 inset-x-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg border-t border-slate-200/90 dark:border-slate-800/90 z-50 px-2 py-2 shadow-2xl flex items-center justify-around">
				{#each visibleNavItems as item}
					{@const isActive = $page.url.pathname === item.href}
					<a
						href={item.href}
						class="flex flex-col items-center justify-center py-1 px-4 rounded-2xl transition-all {isActive ? 'text-indigo-600 dark:text-indigo-400 font-black scale-105' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'}"
					>
						<span class="material-symbols-outlined text-2xl {isActive ? 'fill text-indigo-600 dark:text-indigo-400' : ''}">{item.icon}</span>
						<span class="text-[10px] font-bold mt-0.5">{item.label}</span>
					</a>
				{/each}
			</nav>
		{/if}
	{/if}
</div>

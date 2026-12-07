<script lang="ts">
	import type { Snippet } from 'svelte';
	import { theme } from '$lib/theme.svelte';

	interface Props {
		title: string;
		subtitle?: string;
		timerText?: string;
		progressBadge?: string;
		progressIcon?: string;
		showFinish?: boolean;
		finishLabel?: string;
		onFinish?: () => void;
		exitHref?: string;
		exitLabel?: string;
		extraActions?: Snippet;
	}

	let {
		title,
		subtitle,
		timerText,
		progressBadge,
		progressIcon = 'fact_check',
		showFinish = false,
		finishLabel = 'Selesaikan',
		onFinish,
		exitHref = '/',
		exitLabel = 'Keluar',
		extraActions
	}: Props = $props();
</script>

<header class="sticky top-0 z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 px-4 md:px-8 py-3 shadow-xs">
	<div class="max-w-7xl mx-auto flex items-center justify-between gap-3">
		<!-- Brand + Test Title -->
		<div class="flex items-center gap-3 min-w-0">
			<a href={exitHref} class="flex items-center gap-2.5 group shrink-0" title="Kembali ke Dashboard Asesmen">
				<div class="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20 group-hover:scale-105 transition-transform">
					<span class="material-symbols-outlined text-xl">fact_check</span>
				</div>
				<div class="hidden sm:block">
					<p class="font-extrabold text-sm tracking-tight text-slate-900 dark:text-white leading-tight">
						{title}
					</p>
					{#if subtitle}
						<p class="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
							{subtitle}
						</p>
					{/if}
				</div>
			</a>
		</div>

		<!-- Center / Timer -->
		{#if timerText}
			<div class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 font-mono text-xs font-black tabular-nums">
				<span class="material-symbols-outlined text-base text-amber-600 dark:text-amber-400">alarm</span>
				<span>{timerText}</span>
			</div>
		{/if}

		<!-- Right Controls -->
		<div class="flex items-center gap-2 shrink-0">
			{#if progressBadge}
				<div class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300 font-mono text-xs font-bold tabular-nums">
					<span class="material-symbols-outlined text-sm">{progressIcon}</span>
					<span>{progressBadge}</span>
				</div>
			{/if}

			{#if extraActions}
				{@render extraActions()}
			{/if}

			<button
				type="button"
				onclick={() => theme.toggle()}
				title="Ganti Tema (Light / Dark)"
				aria-label="Ganti tema tampilan"
				class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-300 flex items-center justify-center transition-all border border-slate-200 dark:border-slate-700 cursor-pointer"
			>
				<span class="material-symbols-outlined text-lg">
					{theme.isDark ? 'light_mode' : 'dark_mode'}
				</span>
			</button>

			{#if showFinish && onFinish}
				<button
					type="button"
					onclick={onFinish}
					class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold shadow-md shadow-indigo-600/20 transition-all cursor-pointer active:scale-95"
				>
					<span class="material-symbols-outlined text-base">check_circle</span>
					<span>{finishLabel}</span>
				</button>
			{:else}
				<a
					href={exitHref}
					class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all"
				>
					<span class="material-symbols-outlined text-base">logout</span>
					<span>{exitLabel}</span>
				</a>
			{/if}
		</div>
	</div>
</header>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { beforeNavigate, goto } from '$app/navigation';
	import { fade } from 'svelte/transition';
	import { theme } from '$lib/theme.svelte';
	import { attachDialogFocusTrap } from '$lib/utils/exam';

	interface Props {
		title: string;
		subtitle?: string;
		progressBadge?: string;
		progressIcon?: string;
		showFinish?: boolean;
		finishLabel?: string;
		onFinish?: () => void;
		exitHref?: string;
		exitLabel?: string;
		answeredCount?: number;
		totalCount?: number;
		itemUnit?: string;
		confirmBeforeAction?: boolean;
		confirmFinishOpen?: boolean;
		blockNavigation?: boolean;
		hasTimer?: boolean;
		extraActions?: Snippet;
	}

	let {
		title,
		subtitle,
		progressBadge,
		progressIcon = 'fact_check',
		showFinish = false,
		finishLabel = 'Selesaikan',
		onFinish,
		exitHref = '/',
		exitLabel = 'Keluar',
		answeredCount,
		totalCount,
		itemUnit = 'soal',
		confirmBeforeAction,
		confirmFinishOpen = $bindable(false),
		blockNavigation,
		hasTimer = true,
		extraActions
	}: Props = $props();

	let pendingModal = $state<'finish' | 'exit' | null>(null);
	let dialogEl = $state<HTMLElement | null>(null);
	let pendingNavTarget = $state<string | null>(null);
	let bypassNavGuard = false;

	const shouldConfirm = $derived(confirmBeforeAction ?? showFinish);
	const shouldBlockNavigation = $derived(blockNavigation ?? showFinish);
	const unansweredCount = $derived(
		totalCount !== undefined && answeredCount !== undefined
			? Math.max(0, totalCount - answeredCount)
			: null
	);

	function openModal(kind: 'finish' | 'exit') {
		pendingModal = kind;
		confirmFinishOpen = kind === 'finish';
	}

	function closeModal() {
		pendingModal = null;
		confirmFinishOpen = false;
		pendingNavTarget = null;
	}

	$effect(() => {
		if (confirmFinishOpen && pendingModal !== 'finish') {
			pendingModal = 'finish';
		} else if (!confirmFinishOpen && pendingModal === 'finish') {
			pendingModal = null;
		}
	});

	$effect(() => {
		if (!pendingModal || !dialogEl) return;
		return attachDialogFocusTrap(dialogEl, closeModal);
	});

	beforeNavigate((navigation) => {
		if (bypassNavGuard || !shouldBlockNavigation) return;
		if (navigation.type === 'leave') return;
		navigation.cancel();
		const target = navigation.to?.url
			? `${navigation.to.url.pathname}${navigation.to.url.search}${navigation.to.url.hash}`
			: exitHref;
		pendingNavTarget = target;
		openModal('exit');
	});

	function handleBrandClick(e: MouseEvent) {
		if (shouldConfirm) {
			e.preventDefault();
			pendingNavTarget = exitHref;
			openModal('exit');
		}
	}

	function handleFinishClick() {
		if (shouldConfirm) {
			openModal('finish');
		} else {
			onFinish?.();
		}
	}

	function confirmFinish() {
		bypassNavGuard = true;
		closeModal();
		onFinish?.();
		bypassNavGuard = false;
	}

	async function confirmExit() {
		const target = pendingNavTarget ?? exitHref;
		bypassNavGuard = true;
		closeModal();
		await goto(target);
		bypassNavGuard = false;
	}
</script>

<header class="sticky top-0 z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 px-3 sm:px-4 md:px-8 py-2.5 sm:py-3 shadow-xs">
	<div class="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-3">
		<!-- Brand + Test Title -->
		<div class="flex items-center gap-2.5 sm:gap-3 min-w-0">
			<a href={exitHref} onclick={handleBrandClick} class="flex items-center gap-2 sm:gap-2.5 group shrink-0 min-w-0" title="Kembali ke Dashboard Asesmen">
				<div class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20 group-hover:scale-105 transition-transform shrink-0">
					<span class="material-symbols-outlined text-lg sm:text-xl">fact_check</span>
				</div>
				<div class="min-w-0">
					<p class="font-extrabold text-xs sm:text-sm tracking-tight text-slate-900 dark:text-white leading-tight truncate max-w-[140px] sm:max-w-[260px] md:max-w-none">
						{title}
					</p>
					{#if subtitle}
						<p class="hidden sm:block text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
							{subtitle}
						</p>
					{/if}
				</div>
			</a>
		</div>

		<!-- Right Controls -->
		<div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
			{#if progressBadge}
				<div class="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300 font-mono text-[10px] sm:text-xs font-bold tabular-nums">
					<span class="material-symbols-outlined text-xs sm:text-sm">{progressIcon}</span>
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
				class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-300 flex items-center justify-center transition-all border border-slate-200 dark:border-slate-700 cursor-pointer"
			>
				<span class="material-symbols-outlined text-lg hidden dark:inline-block">light_mode</span>
				<span class="material-symbols-outlined text-lg inline-block dark:hidden">dark_mode</span>
			</button>

			{#if showFinish && onFinish}
				<button
					type="button"
					onclick={handleFinishClick}
					class="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-[11px] sm:text-xs font-bold shadow-md shadow-indigo-600/20 transition-all cursor-pointer active:scale-95"
				>
					<span class="material-symbols-outlined text-base">check_circle</span>
					<span>{finishLabel}</span>
				</button>
			{:else}
				<a
					href={exitHref}
					class="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] sm:text-xs font-bold transition-all"
				>
					<span class="material-symbols-outlined text-base">logout</span>
					<span>{exitLabel}</span>
				</a>
			{/if}
		</div>
	</div>
</header>

{#if pendingModal}
	<div
		class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
		transition:fade={{ duration: 150 }}
	>
		<button
			type="button"
			tabindex="-1"
			aria-label="Tutup dialog konfirmasi"
			onclick={closeModal}
			class="absolute inset-0 cursor-default"
		></button>

		<div
			bind:this={dialogEl}
			role="dialog"
			aria-modal="true"
			aria-labelledby="test-confirm-title"
			class="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5 text-center"
		>
			{#if pendingModal === 'finish'}
				<div
					class="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center border {unansweredCount !== null && unansweredCount > 0
						? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/50 text-amber-600 dark:text-amber-400'
						: 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/50 text-emerald-600 dark:text-emerald-400'}"
				>
					<span class="material-symbols-outlined text-3xl fill">
						{unansweredCount !== null && unansweredCount > 0 ? 'warning' : 'task_alt'}
					</span>
				</div>

				<div class="space-y-1.5">
					<h2 id="test-confirm-title" class="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
						Selesaikan Tes {title}?
					</h2>
					<p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
						{#if unansweredCount !== null && unansweredCount > 0}
							Masih ada <strong class="text-amber-600 dark:text-amber-400">{unansweredCount} dari {totalCount} {itemUnit}</strong> yang belum terjawab. Yakin ingin menyelesaikan tes sekarang?
						{:else if totalCount !== undefined && totalCount > 0}
							Seluruh <strong>{totalCount} {itemUnit}</strong> telah terjawab. Yakin ingin menyelesaikan dan menyimpan hasil tes sekarang?
						{:else}
							Yakin ingin menyelesaikan tes sekarang? Progres pengerjaan Anda akan langsung disimpan.
						{/if}
					</p>
				</div>

				{#if answeredCount !== undefined && totalCount !== undefined && unansweredCount !== null}
					<div class="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3.5 grid grid-cols-2 gap-3 text-xs">
						<div>
							<p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Terjawab</p>
							<p class="font-mono font-black text-indigo-600 dark:text-indigo-400 mt-0.5 tabular-nums">
								{answeredCount} / {totalCount}
							</p>
						</div>
						<div class="border-l border-slate-200 dark:border-slate-800 pl-3">
							<p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Belum Dijawab</p>
							<p class="font-mono font-black mt-0.5 tabular-nums {unansweredCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}">
								{unansweredCount} {itemUnit}
							</p>
						</div>
					</div>
				{/if}

				<div class="flex flex-col-reverse sm:flex-row items-center gap-2.5 pt-1">
					<button
						type="button"
						onclick={closeModal}
						class="w-full sm:flex-1 py-2.5 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer"
					>
						Lanjutkan Tes
					</button>
					<button
						type="button"
						onclick={confirmFinish}
						class="w-full sm:flex-1 py-2.5 px-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-black shadow-md transition-all cursor-pointer active:scale-95"
					>
						Ya, Selesaikan
					</button>
				</div>
			{:else}
				<div class="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/50 text-amber-600 dark:text-amber-400">
					<span class="material-symbols-outlined text-3xl">logout</span>
				</div>

				<div class="space-y-1.5">
					<h2 id="test-confirm-title" class="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
						Keluar ke Dashboard?
					</h2>
					<p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
						{#if hasTimer}
							Tes sedang berlangsung dan waktu pengerjaan tetap berjalan di latar belakang. Jawaban yang sudah dipilih tersimpan otomatis. Yakin ingin keluar ke Dashboard?
						{:else}
							Tes sedang berlangsung. Jawaban yang sudah dipilih tersimpan otomatis. Yakin ingin keluar ke Dashboard?
						{/if}
					</p>
				</div>

				<div class="flex flex-col-reverse sm:flex-row items-center gap-2.5 pt-1">
					<button
						type="button"
						onclick={closeModal}
						class="w-full sm:flex-1 py-2.5 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer"
					>
						Tetap di Halaman Tes
					</button>
					<button
						type="button"
						onclick={confirmExit}
						class="w-full sm:flex-1 py-2.5 px-4 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black shadow-md transition-all cursor-pointer active:scale-95"
					>
						Ya, Keluar
					</button>
				</div>
			{/if}
		</div>
	</div>
{/if}

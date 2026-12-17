<script lang="ts">
	interface Props {
		testTitle: string;
		message: string;
		summaryLabel?: string;
		summaryValue?: string;
		backHref?: string;
		backLabel?: string;
		onRetry?: () => void;
		isSubmitting?: boolean;
		submitError?: string;
		onRetrySubmit?: () => void;
	}

	let {
		testTitle,
		message,
		summaryLabel,
		summaryValue,
		backHref = '/',
		backLabel = 'Kembali ke Dashboard Asesmen',
		onRetry,
		isSubmitting = false,
		submitError = '',
		onRetrySubmit
	}: Props = $props();
</script>

<div class="flex-1 flex items-center justify-center p-4 md:p-8">
	<section class="w-full max-w-xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-8 md:p-10 shadow-xl text-center space-y-6">
		{#if isSubmitting}
			<div class="w-20 h-20 rounded-3xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto shadow-inner">
				<span class="material-symbols-outlined text-4xl animate-spin">progress_activity</span>
			</div>

			<div class="space-y-2">
				<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
					Mengirim Jawaban...
				</span>
				<h1 class="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight text-balance">
					Menyimpan hasil {testTitle}...
				</h1>
				<p class="text-xs md:text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-md mx-auto">
					Mohon tunggu sebentar dan jangan menutup atau meninggalkan halaman ini hingga jawaban selesai dikirim ke server.
				</p>
			</div>

			{#if summaryLabel && summaryValue}
				<div class="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
					<span class="font-bold text-slate-500 dark:text-slate-400">{summaryLabel}</span>
					<span class="font-mono font-black text-indigo-600 dark:text-indigo-400">{summaryValue}</span>
				</div>
			{/if}
		{:else if submitError}
			<div class="w-20 h-20 rounded-3xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/50 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto shadow-inner">
				<span class="material-symbols-outlined text-4xl">cloud_off</span>
			</div>

			<div class="space-y-2">
				<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
					Pengiriman Jawaban Gagal
				</span>
				<h1 class="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight text-balance">
					Hasil {testTitle} Belum Tersimpan di Server
				</h1>
				<div
					role="alert"
					class="rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300 max-w-md mx-auto"
				>
					{submitError}
				</div>
				<p class="text-xs md:text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-md mx-auto">
					Jawaban Anda masih tersimpan aman di browser ini. Klik tombol di bawah untuk mengirim ulang jawaban ke server.
				</p>
			</div>

			{#if summaryLabel && summaryValue}
				<div class="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
					<span class="font-bold text-slate-500 dark:text-slate-400">{summaryLabel}</span>
					<span class="font-mono font-black text-indigo-600 dark:text-indigo-400">{summaryValue}</span>
				</div>
			{/if}

			<div class="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
				{#if onRetrySubmit}
					<button
						type="button"
						onclick={onRetrySubmit}
						class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold shadow-lg shadow-indigo-600/25 transition-all cursor-pointer active:scale-95"
					>
						<span class="material-symbols-outlined text-base">sync</span>
						<span>Kirim Ulang Jawaban</span>
					</button>
				{/if}

				<a
					href={backHref}
					class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all"
				>
					<span class="material-symbols-outlined text-base">dashboard</span>
					<span>{backLabel}</span>
				</a>
			</div>
		{:else}
			<div class="w-20 h-20 rounded-3xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-inner">
				<span class="material-symbols-outlined text-4xl fill">check_circle</span>
			</div>

			<div class="space-y-2">
				<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
					Modul Selesai & Terkunci
				</span>
				<h1 class="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight text-balance">
					Selamat! Terima kasih telah menyelesaikan {testTitle}
				</h1>
				<p class="text-xs md:text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-md mx-auto">
					{message}
				</p>
			</div>

			{#if summaryLabel && summaryValue}
				<div class="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
					<span class="font-bold text-slate-500 dark:text-slate-400">{summaryLabel}</span>
					<span class="font-mono font-black text-indigo-600 dark:text-indigo-400">{summaryValue}</span>
				</div>
			{/if}

			<div class="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
				<a
					href={backHref}
					class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold shadow-lg shadow-indigo-600/25 transition-all active:scale-95"
				>
					<span class="material-symbols-outlined text-base">dashboard</span>
					<span>{backLabel}</span>
				</a>

				{#if onRetry}
					<button
						type="button"
						onclick={onRetry}
						class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer"
					>
						<span class="material-symbols-outlined text-base">replay</span>
						<span>Ulangi Simulasi</span>
					</button>
				{/if}
			</div>
		{/if}
	</section>
</div>

<script lang="ts">
	import { goto } from '$app/navigation';
	import { ALL_TEST_CATALOG } from '$lib/data/participants';
	import { assessment } from '$lib/stores/assessment.svelte';
	import type { ParticipantType, SubmissionRecord } from '$lib/types/assessment';

	const participantTypes: { id: ParticipantType; label: string }[] = [
		{ id: 'karyawan', label: 'Karyawan' },
		{ id: 'kandidat-karyawan', label: 'Kandidat — Karyawan' },
		{ id: 'kandidat-magang', label: 'Kandidat — Magang' }
	];

	const activeConfig = $derived(assessment.activeConfig);
	const profileFields = $derived(assessment.getProfileFields(assessment.participantType));
	const completedCount = $derived(assessment.getCompletedCount(assessment.participantType));
	const totalTests = $derived(activeConfig.tests.length);
	const remainingCount = $derived(Math.max(0, totalTests - completedCount));
	const progressPercent = $derived(totalTests > 0 ? Math.round((completedCount / totalTests) * 100) : 0);
	const isAllDone = $derived(completedCount === totalTests && totalTests > 0);
	const activeSubmission = $derived(assessment.activeSubmission);

	let showProfileEditor = $state(false);
	let showAllCatalog = $state(false);
	let profileSavedToast = $state(false);
	let submissionModal = $state<SubmissionRecord | null>(null);

	function handleSaveProfile(e: Event) {
		e.preventDefault();
		profileSavedToast = true;
		setTimeout(() => {
			profileSavedToast = false;
		}, 2500);
	}

	function handleSubmitAssessment() {
		if (!isAllDone) return;
		const rec = assessment.submitAssessment(assessment.participantType);
		submissionModal = rec;
	}

	function handleResetDemo() {
		assessment.resetDemo();
		goto('/panduan');
	}

	function formatDateTime(iso?: string): string {
		if (!iso) return '-';
		try {
			return new Date(iso).toLocaleString('id-ID', {
				dateStyle: 'medium',
				timeStyle: 'short'
			});
		} catch {
			return iso;
		}
	}

	const allModulesList = Object.values(ALL_TEST_CATALOG);
</script>

<svelte:head>
	<title>Dashboard Asesmen | BCS Assessment</title>
</svelte:head>

{#if assessment.hasAgreedGuidelines}
<div class="space-y-6">
	<!-- WELCOME HERO BANNER (Harmonized with bcs-academy-frontend) -->
	<section class="relative rounded-3xl p-6 md:p-8 bg-gradient-to-r from-indigo-900 via-indigo-950 to-purple-950 border border-indigo-800/40 shadow-xl overflow-hidden">
		<div class="absolute -right-10 -bottom-10 w-64 h-64 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none"></div>

		<div class="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
			<div class="space-y-2">
				<div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-bold uppercase tracking-wider">
					<span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
					<span>Sesi Asesmen Aktif</span>
				</div>
				<h1 class="text-2xl md:text-3xl font-black text-white tracking-tight">
					Selamat Datang, {assessment.candidateName}!
				</h1>
				<p class="text-xs md:text-sm text-slate-300 font-medium">
					{activeConfig.roleDescription} • <span class="font-mono text-indigo-200">{activeConfig.code}</span>
				</p>
			</div>

			<!-- Quick KPI Badges -->
			<div class="grid grid-cols-3 gap-3 bg-slate-900/80 backdrop-blur-md rounded-2xl p-4 border border-slate-800 text-center shrink-0">
				<div>
					<p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Selesai</p>
					<p class="text-xl font-black text-emerald-400 tabular-nums">{completedCount}</p>
				</div>
				<div class="border-x border-slate-800 px-3">
					<p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Tersisa</p>
					<p class="text-xl font-black text-amber-400 tabular-nums">{remainingCount}</p>
				</div>
				<div>
					<p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Progres</p>
					<p class="text-xl font-black text-white tabular-nums">{progressPercent}%</p>
				</div>
			</div>
		</div>
	</section>

	<!-- PARTICIPANT SWITCHER & RESET BAR -->
	<div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-1">
		<div>
			<h2 class="text-lg font-black text-slate-900 dark:text-white tracking-tight">Dashboard Asesmen Peserta</h2>
			<p class="text-xs text-slate-500 dark:text-slate-400">Pilih kategori peserta untuk menyesuaikan paket soal dan form verifikasi data diri.</p>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			<div class="inline-flex flex-wrap p-1 rounded-2xl bg-slate-200/80 dark:bg-slate-900 border border-slate-300/80 dark:border-slate-800 text-xs font-bold" role="group" aria-label="Pilih jenis peserta">
				{#each participantTypes as pt}
					{@const isActive = assessment.participantType === pt.id}
					<button
						type="button"
						aria-pressed={isActive}
						onclick={() => assessment.setParticipantType(pt.id)}
						class="px-3.5 py-1.5 rounded-xl transition-all cursor-pointer {isActive ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}"
					>
						{pt.label}
					</button>
				{/each}
			</div>

			<button
				type="button"
				onclick={handleResetDemo}
				title="Reset progres simulasi dan kembali ke halaman panduan"
				class="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
			>
				<span class="material-symbols-outlined text-base">restart_alt</span>
				<span class="hidden sm:inline">Reset Simulasi</span>
			</button>
		</div>
	</div>

	<!-- STEP 1: DATA DIRI PESERTA -->
	<section aria-labelledby="section-data-diri" class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
		<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
			<div class="flex items-center gap-3">
				<span class="w-8 h-8 rounded-xl bg-indigo-600 text-white inline-flex items-center justify-center font-black text-xs shrink-0">1</span>
				<div>
					<h3 id="section-data-diri" class="text-base font-black text-slate-900 dark:text-white tracking-tight">
						Verifikasi Data Diri
					</h3>
					<p class="text-xs text-slate-500 dark:text-slate-400">
						Kategori: <strong class="text-indigo-600 dark:text-indigo-400">{activeConfig.label}</strong> • {profileFields.length} Kolom Identitas
					</p>
				</div>
			</div>

			<button
				type="button"
				onclick={() => (showProfileEditor = !showProfileEditor)}
				class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer self-start sm:self-auto"
			>
				<span class="material-symbols-outlined text-base">{showProfileEditor ? 'expand_less' : 'edit'}</span>
				<span>{showProfileEditor ? 'Tutup Form Data Diri' : 'Periksa / Ubah Data Diri'}</span>
			</button>
		</div>

		{#if !showProfileEditor}
			<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
				{#each profileFields.slice(0, 4) as field}
					<div class="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800/80">
						<p class="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">{field.label}</p>
						<p class="text-xs font-bold text-slate-800 dark:text-slate-200 truncate mt-0.5">{field.value}</p>
					</div>
				{/each}
			</div>
		{:else}
			<form onsubmit={handleSaveProfile} class="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800/80">
				<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
					{#each profileFields as field}
						<label class="block space-y-1.5">
							<span class="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
								{field.label}
							</span>
							<input
								type={field.type}
								value={field.value}
								oninput={(e) =>
									assessment.updateProfileField(
										assessment.participantType,
										field.label,
										(e.currentTarget as HTMLInputElement).value
									)}
								class="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 focus:border-indigo-500 rounded-2xl py-2.5 px-3.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-medium"
							/>
						</label>
					{/each}
				</div>

				<div class="flex items-center justify-between gap-3 pt-1">
					{#if profileSavedToast}
						<span class="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
							<span class="material-symbols-outlined text-base">check_circle</span>
							<span>Perubahan data diri tersimpan otomatis di perangkat Anda.</span>
						</span>
					{:else}
						<span class="text-[11px] text-slate-400 dark:text-slate-500">Perubahan data disimpan secara otomatis.</span>
					{/if}

					<button
						type="submit"
						class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
					>
						Simpan Data Diri
					</button>
				</div>
			</form>
		{/if}
	</section>

	<!-- STEP 2: PAKET SOAL ASESMEN -->
	<section aria-labelledby="section-paket-soal" class="space-y-4">
		<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
			<div class="flex items-center gap-3">
				<span class="w-8 h-8 rounded-xl bg-indigo-600 text-white inline-flex items-center justify-center font-black text-xs shrink-0">2</span>
				<div>
					<h3 id="section-paket-soal" class="text-lg font-black text-slate-900 dark:text-white tracking-tight">
						Paket Soal Asesmen
					</h3>
					<p class="text-xs text-slate-500 dark:text-slate-400">
						Selesaikan seluruh modul tes sesuai ketentuan kategori {activeConfig.shortLabel}.
					</p>
				</div>
			</div>

			<div class="flex items-center gap-3">
				<span class="text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">
					{completedCount} / {totalTests} Tes Selesai
				</span>
				<div class="w-36 h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
					<div
						class="h-full bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full transition-all duration-500"
						style="width: {progressPercent}%"
					></div>
				</div>
			</div>
		</div>

		<!-- Dynamic Test Module Cards -->
		<div class="grid grid-cols-1 md:grid-cols-2 {totalTests === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-5">
			{#each activeConfig.tests as test, idx}
				{@const prog = assessment.getTestProgress(test.id)}
				{@const isDone = prog.status === 'completed'}
				{@const isInProgress = prog.status === 'in_progress'}
				{@const itemPercent = prog.totalCount > 0 ? Math.min(100, Math.round((prog.answeredCount / prog.totalCount) * 100)) : 0}
				<article class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 shadow-sm hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 flex flex-col justify-between transition-all duration-200">
					<div>
						<!-- Top Badges -->
						<div class="flex items-center justify-between gap-2 mb-3">
							<span class="font-mono px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
								TES 0{idx + 1}
							</span>

							{#if isDone}
								<span class="px-2.5 py-1 rounded-xl text-[10px] font-black bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
									<span class="material-symbols-outlined text-xs">check_circle</span>
									<span>Selesai</span>
								</span>
							{:else if isInProgress}
								<span class="px-2.5 py-1 rounded-xl text-[10px] font-black bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 flex items-center gap-1">
									<span class="material-symbols-outlined text-xs">play_circle</span>
									<span>Sedang Berjalan</span>
								</span>
							{:else}
								<span class="px-2.5 py-1 rounded-xl text-[10px] font-black bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 flex items-center gap-1">
									<span class="material-symbols-outlined text-xs">hourglass_empty</span>
									<span>Belum Dikerjakan</span>
								</span>
							{/if}
						</div>

						<!-- Title & Description -->
						<div class="flex items-center gap-2 mb-1.5">
							<span class="material-symbols-outlined text-xl text-indigo-600 dark:text-indigo-400">{test.icon}</span>
							<h4 class="text-base font-black text-slate-900 dark:text-white tracking-tight">
								{test.name}
							</h4>
						</div>
						<p class="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 mb-2">
							{test.duration} • {test.itemsLabel}
						</p>
						<p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
							{test.desc}
						</p>

						<!-- Item Progress -->
						{#if isDone || isInProgress}
							<div class="space-y-1.5 mb-4">
								<div class="flex items-center justify-between text-[11px] font-bold">
									<span class="text-slate-600 dark:text-slate-300">
										{prog.answeredCount} dari {prog.totalCount} Item
									</span>
									<span class="text-indigo-600 dark:text-indigo-400 tabular-nums">{itemPercent}%</span>
								</div>
								<div class="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
									<div
										class="h-full bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full transition-all duration-300"
										style="width: {itemPercent}%"
									></div>
								</div>
							</div>
						{/if}
					</div>

					<!-- Action Footer -->
					<div class="pt-3 border-t border-slate-100 dark:border-slate-800/80">
						{#if isDone}
							<a
								href={test.route}
								class="w-full bg-slate-800 hover:bg-slate-700 text-white py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm"
							>
								<span class="material-symbols-outlined text-sm">visibility</span>
								<span>Tinjau / Ulangi Tes</span>
							</a>
						{:else}
							<a
								href={test.route}
								class="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-md shadow-indigo-600/20"
							>
								<span>{isInProgress ? 'Lanjutkan Tes' : 'Mulai Tes'}</span>
								<span class="material-symbols-outlined text-sm">arrow_forward</span>
							</a>
						{/if}
					</div>
				</article>
			{/each}
		</div>

		<!-- Quick Access for All 5 Modules (For Reviewers) -->
		<div class="pt-1">
			<button
				type="button"
				onclick={() => (showAllCatalog = !showAllCatalog)}
				class="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
			>
				<span class="material-symbols-outlined text-base">{showAllCatalog ? 'expand_less' : 'apps'}</span>
				<span>{showAllCatalog ? 'Sembunyikan Semua Modul Prototype' : 'Lihat Akses Cepat Seluruh 5 Modul Tes (Kraepelin, PAPI, CFIT 3, TIU 5, TBC*)'}</span>
			</button>

			{#if showAllCatalog}
				<div class="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
					{#each allModulesList as mod}
						<a
							href={mod.route}
							class="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 transition-all flex items-center justify-between gap-2 group"
						>
							<div class="min-w-0">
								<p class="text-xs font-black text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 truncate">
									{mod.name}
								</p>
								<p class="text-[10px] text-slate-500 dark:text-slate-400 truncate">{mod.duration} • {mod.itemsLabel}</p>
							</div>
							<span class="material-symbols-outlined text-base text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">open_in_new</span>
						</a>
					{/each}
				</div>
			{/if}
		</div>
	</section>

	<!-- STEP 3: SCORING & PENGIRIMAN HASIL -->
	<section aria-labelledby="section-scoring" class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
		<div class="flex items-start gap-4">
			<span class="w-8 h-8 rounded-xl {isAllDone ? 'bg-emerald-600' : 'bg-indigo-600'} text-white inline-flex items-center justify-center font-black text-xs shrink-0">3</span>
			<div class="space-y-1">
				<h3 id="section-scoring" class="text-base font-black text-slate-900 dark:text-white tracking-tight">
					Scoring & Pengiriman Hasil
				</h3>
				{#if activeSubmission}
					<p class="text-xs text-emerald-700 dark:text-emerald-300 font-semibold leading-relaxed">
						Hasil asesmen telah terkirim ke Tim Rekrutmen PT Buana Centra Swakarsa dengan nomor resi <span class="font-mono font-black">{activeSubmission.receiptId}</span> ({formatDateTime(activeSubmission.submittedAt)}).
					</p>
				{:else}
					<p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-2xl">
						Setelah semua paket soal ({totalTests} modul) selesai dikerjakan, sistem akan melakukan scoring otomatis dan mengirimkan hasil ke Tim Rekrutmen PT Buana Centra Swakarsa.
					</p>
				{/if}
			</div>
		</div>

		{#if activeSubmission}
			<button
				type="button"
				onclick={() => (submissionModal = activeSubmission)}
				class="w-full md:w-auto px-5 py-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 shrink-0 cursor-pointer"
			>
				<span class="material-symbols-outlined text-base fill">verified</span>
				<span>Lihat Bukti Pengiriman</span>
			</button>
		{:else if isAllDone}
			<button
				type="button"
				onclick={handleSubmitAssessment}
				class="w-full md:w-auto px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-black shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 shrink-0 cursor-pointer active:scale-95 transition-all"
			>
				<span class="material-symbols-outlined text-base">send</span>
				<span>Kirim Hasil Asesmen</span>
			</button>
		{:else}
			<button
				type="button"
				disabled
				class="w-full md:w-auto px-5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 text-xs font-bold flex items-center justify-center gap-2 cursor-not-allowed border border-slate-200/80 dark:border-slate-700/80 shrink-0"
			>
				<span class="material-symbols-outlined text-base">lock</span>
				<span>Menunggu Paket Soal ({completedCount}/{totalTests})</span>
			</button>
		{/if}
	</section>
</div>
{:else}
	<div class="min-h-[60vh] flex items-center justify-center p-4">
		<div class="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center space-y-4 shadow-lg">
			<div class="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto">
				<span class="material-symbols-outlined text-3xl">policy</span>
			</div>
			<h1 class="text-lg font-black text-slate-900 dark:text-white tracking-tight">
				Mengarahkan ke Halaman Panduan...
			</h1>
			<p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
				Anda perlu membaca dan menyetujui panduan serta ketentuan asesmen terlebih dahulu sebelum masuk ke Dashboard Asesmen.
			</p>
			<a
				href="/panduan"
				class="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md transition-all"
			>
				<span>Buka Halaman Panduan</span>
				<span class="material-symbols-outlined text-base">arrow_forward</span>
			</a>
		</div>
	</div>
{/if}

<!-- SUBMISSION RECEIPT MODAL -->
{#if submissionModal}
	<div class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
		<div role="dialog" aria-modal="true" aria-labelledby="receipt-title" class="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5 text-center">
			<div class="w-16 h-16 rounded-3xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
				<span class="material-symbols-outlined text-3xl fill">task_alt</span>
			</div>

			<div class="space-y-1.5">
				<span class="font-mono text-[11px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
					{submissionModal.receiptId}
				</span>
				<h2 id="receipt-title" class="text-xl font-black text-slate-900 dark:text-white tracking-tight">
					Asesmen Berhasil Dikirim!
				</h2>
				<p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
					Seluruh jawaban untuk peserta <strong>{submissionModal.candidateName}</strong> ({submissionModal.candidateCode}) telah masuk ke sistem evaluasi PT Buana Centra Swakarsa.
				</p>
			</div>

			<div class="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-4 text-left space-y-2 text-xs">
				<div class="flex justify-between">
					<span class="text-slate-500 dark:text-slate-400">Waktu Pengiriman</span>
					<span class="font-bold text-slate-800 dark:text-slate-200">{formatDateTime(submissionModal.submittedAt)}</span>
				</div>
				<div class="flex justify-between">
					<span class="text-slate-500 dark:text-slate-400">Modul Terselesaikan</span>
					<span class="font-bold text-emerald-600 dark:text-emerald-400">{submissionModal.completedTests.length} Modul</span>
				</div>
			</div>

			<button
				type="button"
				onclick={() => (submissionModal = null)}
				class="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md transition-all cursor-pointer"
			>
				Tutup Ringkasan
			</button>
		</div>
	</div>
{/if}

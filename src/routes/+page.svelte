<script lang="ts">
	import { goto } from '$app/navigation';
	import { fade } from 'svelte/transition';
	import { ENABLE_DEV_HELPERS } from '$lib/config/env';
	import { ApiError, assessmentApi } from '$lib/services/assessmentApi';
	import { assessment } from '$lib/stores/assessment.svelte';
	import type { SubmissionRecord, TestId } from '$lib/types/assessment';
	import { attachDialogFocusTrap } from '$lib/utils/exam';

	const activeConfig = $derived(assessment.activeConfig);
	const hasSchedule = $derived(assessment.hasSchedule);
	const scheduleMessage = $derived(
		assessment.scheduleMessage || 'Anda tidak memiliki jadwal assessment/psikolog.'
	);
	const profileFields = $derived(assessment.getProfileFields(assessment.participantType));
	const completedCount = $derived(assessment.getCompletedCount(assessment.participantType));
	const totalTests = $derived(activeConfig.tests.length);
	const remainingCount = $derived(Math.max(0, totalTests - completedCount));
	const progressPercent = $derived(totalTests > 0 ? Math.round((completedCount / totalTests) * 100) : 0);
	const isAllDone = $derived(completedCount === totalTests && totalTests > 0);
	const activeSubmission = $derived(assessment.activeSubmission);

	let showProfileEditor = $state(false);
	let profileSavedToast = $state(false);
	let isSavingProfile = $state(false);
	let profileSaveError = $state('');
	let profileErrors = $state<Record<string, string>>({});
	let isSubmittingAssessment = $state(false);
	let submitError = $state('');
	let submissionModal = $state<SubmissionRecord | null>(null);
	let receiptDialogEl = $state<HTMLElement | null>(null);
	let copiedReceipt = $state(false);
	let showResetModal = $state(false);
	let resetDialogEl = $state<HTMLElement | null>(null);

	$effect(() => {
		if (!submissionModal || !receiptDialogEl) return;
		return attachDialogFocusTrap(receiptDialogEl, () => (submissionModal = null));
	});

	$effect(() => {
		if (!showResetModal || !resetDialogEl) return;
		return attachDialogFocusTrap(resetDialogEl, () => (showResetModal = false));
	});

	async function handleSaveProfile(e: Event) {
		e.preventDefault();
		if (!hasSchedule || isSavingProfile) return;
		profileSaveError = '';
		const errors = assessment.validateProfile(assessment.participantType);
		profileErrors = errors;
		if (Object.keys(errors).length > 0) {
			profileSavedToast = false;
			return;
		}
		const profileMap: Record<string, string> = {};
		for (const f of profileFields) {
			profileMap[f.label] = f.value;
		}
		isSavingProfile = true;
		try {
			await assessmentApi.updateProfile(assessment.participantType, profileMap);
			profileSavedToast = true;
		} catch (err) {
			profileSavedToast = false;
			if (err instanceof ApiError && err.code === 'NO_ASSESSMENT_SCHEDULE') {
				showProfileEditor = false;
				profileSaveError = '';
				return;
			}
			profileSaveError =
				err instanceof Error
					? err.message
					: 'Gagal menyimpan data diri ke server. Silakan coba lagi.';
		} finally {
			isSavingProfile = false;
		}
	}

	async function handleSubmitAssessment() {
		if (!hasSchedule || !isAllDone || activeSubmission || isSubmittingAssessment) return;
		const errors = assessment.validateProfile(assessment.participantType);
		if (Object.keys(errors).length > 0) {
			profileErrors = errors;
			showProfileEditor = true;
			submitError = 'Lengkapi data diri Anda yang masih belum valid sebelum mengirim hasil.';
			return;
		}
		submitError = '';
		isSubmittingAssessment = true;
		showProfileEditor = false;
		try {
			const profileMap: Record<string, string> = {};
			for (const f of profileFields) {
				profileMap[f.label] = f.value;
			}
			const testAnswers: Partial<Record<TestId, Record<string, unknown>>> = {};
			for (const test of activeConfig.tests) {
				const prog = assessment.getTestProgress(test.id);
				if (prog.answers) {
					testAnswers[test.id] = prog.answers;
				}
			}
			const receipt = await assessmentApi.finalizeAssessment({
				participantType: assessment.participantType,
				username: assessment.username,
				candidateName: assessment.candidateName,
				candidateCode: activeConfig.code,
				profile: profileMap,
				completedTests: activeConfig.tests.map((t) => t.id),
				testAnswers
			});
			const saved = assessment.submitAssessment(assessment.participantType, receipt);
			if (saved) {
				submissionModal = saved;
			}
		} catch (err) {
			if (err instanceof ApiError && err.code === 'NO_ASSESSMENT_SCHEDULE') {
				submitError = '';
				return;
			}
			submitError = err instanceof Error ? err.message : 'Gagal mengirim hasil asesmen.';
		} finally {
			isSubmittingAssessment = false;
		}
	}

	async function copyReceiptId(receiptId: string) {
		if (typeof navigator === 'undefined' || !navigator.clipboard) return;
		try {
			await navigator.clipboard.writeText(receiptId);
			copiedReceipt = true;
			setTimeout(() => {
				copiedReceipt = false;
			}, 2000);
		} catch {
			// Ignore clipboard permission errors
		}
	}

	function confirmResetDemo() {
		showResetModal = false;
		assessment.resetDemo();
		goto('/panduan', { replaceState: true });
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
</script>

<svelte:head>
	<title>Dashboard Asesmen | BCS Assessment</title>
</svelte:head>

{#if assessment.hasAgreedGuidelines && assessment.isLoggedIn}
<div class="space-y-6">
	<!-- WELCOME HERO BANNER (Harmonized with bcs-academy-frontend) -->
	<section class="relative rounded-3xl p-6 md:p-8 bg-gradient-to-r from-indigo-900 via-indigo-950 to-purple-950 border border-indigo-800/40 shadow-xl overflow-hidden">
		<div class="absolute -right-10 -bottom-10 w-64 h-64 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none"></div>

		<div class="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
			<div class="space-y-2">
				{#if activeSubmission}
					<div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold uppercase tracking-wider">
						<span class="material-symbols-outlined text-sm">lock</span>
						<span>Asesmen Terkirim & Terkunci</span>
					</div>
				{:else if !hasSchedule}
					<div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/30 text-xs font-bold uppercase tracking-wider">
						<span class="material-symbols-outlined text-sm">event_busy</span>
						<span>Belum Ada Jadwal Asesmen</span>
					</div>
				{:else}
					<div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-bold uppercase tracking-wider">
						<span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
						<span>Sesi Asesmen Aktif</span>
					</div>
				{/if}
				<h1 class="text-2xl md:text-3xl font-black text-white tracking-tight">
					Selamat Datang, {assessment.candidateName}!
				</h1>
				<p class="text-xs md:text-sm text-slate-300 font-medium">
					{activeConfig.roleDescription} • <span class="font-mono text-indigo-200">{activeConfig.code}</span>
				</p>
			</div>

			{#if hasSchedule}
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
			{/if}
		</div>
	</section>

	{#if !hasSchedule}
		<section
			role="status"
			class="rounded-3xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/60 p-6 md:p-7 shadow-sm flex flex-col sm:flex-row items-start gap-4"
		>
			<div class="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-900/50 border border-amber-200 dark:border-amber-700/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
				<span class="material-symbols-outlined text-2xl">event_busy</span>
			</div>
			<div class="space-y-1.5">
				<h2 class="text-base md:text-lg font-black text-slate-900 dark:text-white tracking-tight">
					Jadwal Asesmen Belum Tersedia
				</h2>
				<p class="text-sm font-bold text-amber-900 dark:text-amber-200 leading-relaxed">
					{scheduleMessage}
				</p>
				<p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
					Apabila Anda seharusnya mengikuti sesi asesmen, silakan hubungi Tim HR / Rekrutmen PT Buana Centra Swakarsa untuk penjadwalan akun Anda.
				</p>
			</div>
		</section>
	{/if}

	<!-- PARTICIPANT HEADER & RESET BAR -->
	<div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-1">
		<div>
			<h2 class="text-lg font-black text-slate-900 dark:text-white tracking-tight">Dashboard Asesmen Peserta</h2>
			<p class="text-xs text-slate-500 dark:text-slate-400">
				{hasSchedule
					? 'Periksa data diri dan selesaikan seluruh modul asesmen yang ditetapkan untuk akun Anda.'
					: 'Akun karyawan Anda berhasil diverifikasi melalui sistem Presensi BCS.'}
			</p>
		</div>

		{#if ENABLE_DEV_HELPERS}
			<button
				type="button"
				onclick={() => (showResetModal = true)}
				title="Reset progres simulasi dan kembali ke halaman panduan"
				class="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs shrink-0"
			>
				<span class="material-symbols-outlined text-base">restart_alt</span>
				<span>Reset Simulasi</span>
			</button>
		{/if}
	</div>

	<!-- STEP 1: DATA DIRI PESERTA -->
	<section aria-labelledby="section-data-diri" class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
		<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
			<div class="flex items-center gap-3">
				{#if hasSchedule}
					<span class="w-8 h-8 rounded-xl bg-indigo-600 text-white inline-flex items-center justify-center font-black text-xs shrink-0">1</span>
				{:else}
					<span class="w-8 h-8 rounded-xl bg-indigo-600 text-white inline-flex items-center justify-center shrink-0">
						<span class="material-symbols-outlined text-base">badge</span>
					</span>
				{/if}
				<div>
					<h3 id="section-data-diri" class="text-base font-black text-slate-900 dark:text-white tracking-tight">
						{hasSchedule ? 'Verifikasi Data Diri' : 'Identitas Karyawan'}
					</h3>
					<p class="text-xs text-slate-500 dark:text-slate-400">
						Kategori: <strong class="text-indigo-600 dark:text-indigo-400">{activeConfig.label}</strong> • {profileFields.length} Kolom Identitas
					</p>
				</div>
			</div>

			{#if !hasSchedule}
				<span class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-xs font-bold self-start sm:self-auto">
					<span class="material-symbols-outlined text-base">visibility</span>
					<span>Data Profil (Hanya Lihat)</span>
				</span>
			{:else if activeSubmission}
				<span class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-xs font-bold self-start sm:self-auto">
					<span class="material-symbols-outlined text-base">lock</span>
					<span>Data Terkunci</span>
				</span>
			{:else}
				<button
					type="button"
					onclick={() => {
						showProfileEditor = !showProfileEditor;
						profileSavedToast = false;
						profileSaveError = '';
					}}
					class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer self-start sm:self-auto"
				>
					<span class="material-symbols-outlined text-base">{showProfileEditor ? 'expand_less' : 'edit'}</span>
					<span>{showProfileEditor ? 'Tutup Form Data Diri' : 'Periksa / Ubah Data Diri'}</span>
				</button>
			{/if}
		</div>

		{#if !hasSchedule}
			<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
				{#each profileFields as field}
					<div class="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800/80">
						<p class="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{field.label}</p>
						<p class="text-xs font-bold text-slate-800 dark:text-slate-200 truncate mt-0.5 {field.label === 'Participant ID' ? 'font-mono' : ''}">{field.value || '-'}</p>
					</div>
				{/each}
			</div>
		{:else if !showProfileEditor || activeSubmission}
			<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
				{#each profileFields.slice(0, 4) as field}
					<div class="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800/80">
						<p class="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{field.label}</p>
						<p class="text-xs font-bold text-slate-800 dark:text-slate-200 truncate mt-0.5 {field.label === 'Participant ID' ? 'font-mono' : ''}">{field.value || '-'}</p>
					</div>
				{/each}
			</div>
		{:else}
			<form onsubmit={handleSaveProfile} novalidate class="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800/80">
				<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
					{#each profileFields as field}
						{@const fieldError = profileErrors[field.label]}
						<label class="block space-y-1.5">
							<span class="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
								{field.label}
							</span>
							{#if field.type === 'select' && field.options}
								<select
									value={field.value}
									aria-invalid={Boolean(fieldError)}
									onchange={(e) => {
										profileSavedToast = false;
										profileSaveError = '';
										assessment.updateProfileField(
											assessment.participantType,
											field.label,
											(e.currentTarget as HTMLSelectElement).value
										);
										if (fieldError) {
											const nextErrs = { ...profileErrors };
											delete nextErrs[field.label];
											profileErrors = nextErrs;
										}
									}}
									class="w-full bg-slate-50 dark:bg-slate-800/80 border {fieldError ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20' : 'border-slate-200 dark:border-slate-700 focus:border-indigo-500 focus:ring-indigo-500/20'} rounded-2xl py-2.5 px-3.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 font-medium cursor-pointer"
								>
									{#if !field.options.includes(field.value)}
										<option value="">-- Pilih {field.label} --</option>
									{/if}
									{#each field.options as option}
										<option value={option}>{option}</option>
									{/each}
								</select>
							{:else}
								<input
									type={field.type}
									value={field.value}
									readonly={field.readonly}
									aria-readonly={field.readonly ? 'true' : undefined}
									aria-invalid={Boolean(fieldError)}
									oninput={(e) => {
										if (field.readonly) return;
										profileSavedToast = false;
										profileSaveError = '';
										assessment.updateProfileField(
											assessment.participantType,
											field.label,
											(e.currentTarget as HTMLInputElement).value
										);
										if (fieldError) {
											const nextErrs = { ...profileErrors };
											delete nextErrs[field.label];
											profileErrors = nextErrs;
										}
									}}
									class="w-full border rounded-2xl py-2.5 px-3.5 text-xs focus:outline-none font-medium {field.label === 'Participant ID' ? 'font-mono' : ''} {field.readonly ? 'bg-slate-100/80 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 border-slate-200/80 dark:border-slate-700/60 cursor-not-allowed' : `bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:ring-2 ${fieldError ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20' : 'border-slate-200 dark:border-slate-700 focus:border-indigo-500 focus:ring-indigo-500/20'}`}"
								/>
							{/if}
							{#if fieldError}
								<span class="block text-[11px] font-semibold text-rose-600 dark:text-rose-400">{fieldError}</span>
							{/if}
						</label>
					{/each}
				</div>

				{#if profileSaveError}
					<div
						role="alert"
						class="flex items-center gap-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 px-4 py-3 text-xs font-bold text-rose-700 dark:text-rose-300"
					>
						<span class="material-symbols-outlined text-base shrink-0">error</span>
						<span>{profileSaveError}</span>
					</div>
				{/if}

				{#if profileSavedToast}
					<div
						role="status"
						class="flex items-center gap-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 px-4 py-3 text-xs font-bold text-emerald-700 dark:text-emerald-300"
					>
						<span class="material-symbols-outlined text-base fill shrink-0">check_circle</span>
						<span>Perubahan data diri berhasil disimpan.</span>
					</div>
				{:else}
					<div class="flex flex-wrap items-center justify-between gap-3 pt-1">
						{#if Object.keys(profileErrors).length > 0}
							<span class="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 dark:text-rose-400">
								<span class="material-symbols-outlined text-base">error</span>
								<span>Periksa kembali kolom yang masih belum valid.</span>
							</span>
						{:else}
							<span class="text-[11px] text-slate-500 dark:text-slate-400">Perubahan data disimpan secara otomatis.</span>
						{/if}

						<button
							type="submit"
							disabled={isSavingProfile}
							class="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
						>
							{#if isSavingProfile}
								<span class="material-symbols-outlined text-sm animate-spin">progress_activity</span>
								<span>Menyimpan...</span>
							{:else}
								<span>Simpan Data Diri</span>
							{/if}
						</button>
					</div>
				{/if}
			</form>
		{/if}
	</section>

	{#if hasSchedule}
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
				<article class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 shadow-sm flex flex-col justify-between transition-all duration-200 {activeSubmission ? 'opacity-95' : 'hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700'}">
					<div>
						<!-- Top Badges -->
						<div class="flex items-center justify-between gap-2 mb-3">
							<span class="font-mono px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
								{test.code ?? `TES 0${idx + 1}`}{#if test.version}<span class="ml-1 opacity-75">v{test.version}</span>{/if}
							</span>

							{#if activeSubmission}
								<span class="px-2.5 py-1 rounded-xl text-[10px] font-black bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
									<span class="material-symbols-outlined text-xs">lock</span>
									<span>Terkunci</span>
								</span>
							{:else if isDone}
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
						{#if activeSubmission}
							<button
								type="button"
								disabled
								class="w-full bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 border border-slate-200/80 dark:border-slate-700/80 py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-not-allowed"
							>
								<span class="material-symbols-outlined text-sm">lock</span>
								<span>Tes Terkunci</span>
							</button>
						{:else if isDone}
							<button
								type="button"
								disabled
								class="w-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-not-allowed"
							>
								<span class="material-symbols-outlined text-sm">lock</span>
								<span>Modul Selesai & Terkunci</span>
							</button>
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
			<div class="flex flex-col items-end gap-2 w-full md:w-auto">
				{#if submitError}
					<p class="text-xs font-semibold text-rose-600 dark:text-rose-400">{submitError}</p>
				{/if}
				<button
					type="button"
					disabled={isSubmittingAssessment}
					onclick={handleSubmitAssessment}
					class="w-full md:w-auto px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:opacity-70 text-white text-xs font-black shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 shrink-0 cursor-pointer active:scale-95 transition-all"
				>
					{#if isSubmittingAssessment}
						<span class="material-symbols-outlined text-base animate-spin">progress_activity</span>
						<span>Mengirim...</span>
					{:else}
						<span class="material-symbols-outlined text-base">send</span>
						<span>Kirim Hasil Asesmen</span>
					{/if}
				</button>
			</div>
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
	{/if}
</div>
{:else}
	<div class="min-h-screen flex items-center justify-center p-4">
		<div class="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center space-y-4 shadow-lg">
			<div class="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto">
				<span class="material-symbols-outlined text-3xl">
					{assessment.hasAgreedGuidelines ? 'login' : 'policy'}
				</span>
			</div>
			<h1 class="text-lg font-black text-slate-900 dark:text-white tracking-tight">
				{assessment.hasAgreedGuidelines ? 'Mengarahkan ke Halaman Login...' : 'Mengarahkan ke Halaman Panduan...'}
			</h1>
			<p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
				{assessment.hasAgreedGuidelines
					? 'Silakan masuk menggunakan akun asesmen Anda sebelum mengakses Dashboard Asesmen.'
					: 'Anda perlu membaca dan menyetujui panduan serta ketentuan asesmen terlebih dahulu sebelum masuk ke halaman Login dan Dashboard.'}
			</p>
			<a
				href={assessment.hasAgreedGuidelines ? '/login' : '/panduan'}
				class="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md transition-all"
			>
				<span>{assessment.hasAgreedGuidelines ? 'Buka Halaman Login' : 'Buka Halaman Panduan'}</span>
				<span class="material-symbols-outlined text-base">arrow_forward</span>
			</a>
		</div>
	</div>
{/if}

<!-- RESET CONFIRMATION MODAL -->
{#if ENABLE_DEV_HELPERS && showResetModal}
	<div
		class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
		transition:fade={{ duration: 150 }}
	>
		<button
			type="button"
			tabindex="-1"
			aria-label="Tutup dialog reset simulasi"
			onclick={() => (showResetModal = false)}
			class="absolute inset-0 cursor-default"
		></button>

		<div
			bind:this={resetDialogEl}
			role="dialog"
			aria-modal="true"
			aria-labelledby="reset-confirm-title"
			class="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5 text-center"
		>
			<div class="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/50 text-rose-600 dark:text-rose-400">
				<span class="material-symbols-outlined text-3xl">restart_alt</span>
			</div>

			<div class="space-y-1.5">
				<h2 id="reset-confirm-title" class="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
					Reset Seluruh Simulasi?
				</h2>
				<p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
					Semua progres modul tes, jawaban sementara, perubahan data diri, dan bukti pengiriman pada perangkat ini akan dihapus permanen.
				</p>
			</div>

			<div class="flex flex-col-reverse sm:flex-row items-center gap-2.5 pt-1">
				<button
					type="button"
					onclick={() => (showResetModal = false)}
					class="w-full sm:flex-1 py-2.5 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer"
				>
					Batal
				</button>
				<button
					type="button"
					onclick={confirmResetDemo}
					class="w-full sm:flex-1 py-2.5 px-4 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black shadow-md transition-all cursor-pointer active:scale-95"
				>
					Ya, Reset Sekarang
				</button>
			</div>
		</div>
	</div>
{/if}

<!-- SUBMISSION RECEIPT MODAL -->
{#if submissionModal}
	<div
		class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
		transition:fade={{ duration: 150 }}
	>
		<button
			type="button"
			tabindex="-1"
			aria-label="Tutup bukti pengiriman"
			onclick={() => (submissionModal = null)}
			class="absolute inset-0 cursor-default"
		></button>

		<div
			bind:this={receiptDialogEl}
			role="dialog"
			aria-modal="true"
			aria-labelledby="receipt-title"
			class="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5 text-center"
		>
			<div class="w-16 h-16 rounded-3xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
				<span class="material-symbols-outlined text-3xl fill">task_alt</span>
			</div>

			<div class="space-y-1.5">
				<div class="inline-flex items-center gap-2">
					<span class="font-mono text-[11px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
						{submissionModal.receiptId}
					</span>
					<button
						type="button"
						onclick={() => submissionModal && copyReceiptId(submissionModal.receiptId)}
						title="Salin nomor resi"
						class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold cursor-pointer transition-colors"
					>
						<span class="material-symbols-outlined text-xs">{copiedReceipt ? 'check' : 'content_copy'}</span>
						<span>{copiedReceipt ? 'Tersalin' : 'Salin'}</span>
					</button>
				</div>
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

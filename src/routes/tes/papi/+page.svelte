<script lang="ts">
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import TestHeader from '$lib/components/TestHeader.svelte';
	import TestCompletionCard from '$lib/components/TestCompletionCard.svelte';
	import { assessmentApi } from '$lib/services/assessmentApi';
	import { assessment } from '$lib/stores/assessment.svelte';
	import type { PapiPackageDto } from '$lib/types/assessment';
	import {
		attachBeforeUnloadGuard,
		attachDialogFocusTrap,
		hasOpenDialog,
		readExamAutosave,
		writeExamAutosave
	} from '$lib/utils/exam';

	type Stage = 'intro' | 'running' | 'completed';

	let pkg = $state<PapiPackageDto | null>(null);
	let loading = $state(true);
	let loadError = $state<string | null>(null);

	let stage = $state<Stage>('intro');
	let currentIndex = $state(0);
	let selectedAnswers = $state<Record<number, 'A' | 'B'>>({});
	let showNavigator = $state(false);
	let confirmFinishOpen = $state(false);
	let drawerEl = $state<HTMLElement | null>(null);
	let isSubmittingResult = $state(false);
	let submitError = $state('');
	let pendingCompletedAt = $state<string | null>(null);

	const questions = $derived(pkg?.items ?? []);
	const currentQ = $derived(questions[currentIndex]);
	const answeredCount = $derived(Object.keys(selectedAnswers).length);
	const unansweredCount = $derived(questions.length - answeredCount);
	const firstUnansweredIndex = $derived.by(() => {
		for (let i = 0; i < questions.length; i++) {
			if (!selectedAnswers[questions[i].num]) return i;
		}
		return null;
	});
	const isAllAnswered = $derived(firstUnansweredIndex === null);
	const progressPct = $derived(
		questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0
	);

	async function loadPapi() {
		loading = true;
		loadError = null;
		try {
			const loaded = await assessmentApi.getPapiPackage();
			pkg = loaded;

			const parsed = readExamAutosave<{
				stage: Stage;
				currentIndex: number;
				selectedAnswers: Record<number, 'A' | 'B'>;
			}>(assessment.getAutosaveKey('papi'));

			if (parsed) {
				if (parsed.selectedAnswers && typeof parsed.selectedAnswers === 'object') {
					selectedAnswers = parsed.selectedAnswers;
				}
				if (typeof parsed.currentIndex === 'number') {
					currentIndex = Math.min(loaded.items.length - 1, Math.max(0, parsed.currentIndex));
				}
				if (assessment.isTestCompleted('papi')) {
					stage = 'completed';
					return;
				}
				if (parsed.stage === 'completed') {
					stage = 'completed';
					void submitCompletedResult();
					return;
				}
				if (parsed.stage === 'running') {
					stage = 'running';
				}
			}
			if (assessment.isTestCompleted('papi')) {
				stage = 'completed';
			}
		} catch (err) {
			loadError = err instanceof Error ? err.message : 'Gagal memuat paket soal Personality.';
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void loadPapi();
	});

	$effect(() => {
		const shouldProtect = stage === 'running' || isSubmittingResult || Boolean(submitError);
		if (!shouldProtect) return;
		return attachBeforeUnloadGuard(
			() => stage === 'running' || isSubmittingResult || Boolean(submitError)
		);
	});

	$effect(() => {
		if (!showNavigator || !drawerEl) return;
		return attachDialogFocusTrap(drawerEl, () => (showNavigator = false));
	});

	$effect(() => {
		if (stage !== 'running') return;
		function onKeyDown(e: KeyboardEvent) {
			if (showNavigator || hasOpenDialog()) return;
			const upper = e.key.toUpperCase();
			if (upper === 'A' || e.key === '1') {
				e.preventDefault();
				chooseStatement('A');
			} else if (upper === 'B' || e.key === '2') {
				e.preventDefault();
				chooseStatement('B');
			} else if (e.key === 'ArrowLeft' && currentIndex > 0) {
				e.preventDefault();
				goToQuestion(currentIndex - 1);
			} else if (e.key === 'ArrowRight' && currentIndex < questions.length - 1) {
				e.preventDefault();
				goToQuestion(currentIndex + 1);
			}
		}
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	});

	function goToQuestion(idx: number) {
		currentIndex = Math.min(questions.length - 1, Math.max(0, idx));
		persistAutosave();
	}

	function selectQuestionFromNavigator(idx: number) {
		goToQuestion(idx);
		showNavigator = false;
	}

	function jumpToFirstUnanswered() {
		const idx = questions.findIndex((q) => !selectedAnswers[q.num]);
		if (idx !== -1) {
			selectQuestionFromNavigator(idx);
		}
	}

	function persistAutosave() {
		writeExamAutosave(assessment.getAutosaveKey('papi'), {
			stage,
			currentIndex,
			selectedAnswers,
			updatedAt: Date.now()
		});
	}

	function startTest() {
		if (assessment.isTestCompleted('papi')) {
			stage = 'completed';
			return;
		}
		stage = 'running';
		assessment.setTestProgress('papi', {
			status: 'in_progress',
			answeredCount,
			totalCount: questions.length
		});
		persistAutosave();
	}

	function chooseStatement(choice: 'A' | 'B') {
		if (!currentQ) return;
		selectedAnswers = { ...selectedAnswers, [currentQ.num]: choice };
		persistAutosave();
		assessment.setTestProgress('papi', {
			status: 'in_progress',
			answeredCount: Object.keys(selectedAnswers).length,
			totalCount: questions.length
		});
	}

	function handleNext() {
		if (currentIndex < questions.length - 1) {
			goToQuestion(currentIndex + 1);
		} else if (firstUnansweredIndex !== null) {
			goToQuestion(firstUnansweredIndex);
		} else {
			confirmFinishOpen = true;
		}
	}

	async function submitCompletedResult() {
		if (isSubmittingResult || assessment.isTestCompleted('papi')) return;
		isSubmittingResult = true;
		submitError = '';
		const count = Object.keys(selectedAnswers).length;
		const summary = `${count}/${questions.length} pernyataan terjawab`;
		const completedAt = pendingCompletedAt ?? new Date().toISOString();
		pendingCompletedAt = completedAt;

		try {
			await assessmentApi.submitTestResult({
				testId: 'papi',
				participantType: assessment.participantType,
				username: assessment.username,
				answeredCount: count,
				totalCount: questions.length,
				answers: selectedAnswers,
				completedAt,
				summary
			});
			assessment.completeTest(
				'papi',
				count,
				questions.length,
				summary,
				assessment.participantType,
				selectedAnswers
			);
		} catch (err) {
			submitError =
				err instanceof Error
					? err.message
					: 'Gagal mengirim jawaban ke server. Periksa koneksi internet Anda lalu coba lagi.';
		} finally {
			isSubmittingResult = false;
		}
	}

	function finishTest() {
		if (stage === 'completed') return;
		showNavigator = false;
		stage = 'completed';
		persistAutosave();
		void submitCompletedResult();
	}
</script>

<svelte:head>
	<title>Personality | BCS Assessment</title>
</svelte:head>

<div class="min-h-screen flex flex-col">
	{#if loading}
		<TestHeader title="Personality" subtitle="Memuat Pernyataan..." exitHref="/" />
		<main class="flex-1 flex items-center justify-center p-6">
			<div class="flex flex-col items-center gap-3 text-slate-500 dark:text-slate-400">
				<span class="material-symbols-outlined text-3xl animate-spin text-indigo-600 dark:text-indigo-400">progress_activity</span>
				<p class="text-xs font-bold">Menyiapkan modul Personality...</p>
			</div>
		</main>
	{:else if loadError}
		<TestHeader title="Personality" exitHref="/" />
		<main class="flex-1 flex items-center justify-center p-6">
			<div class="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 text-center space-y-4 shadow-lg">
				<span class="material-symbols-outlined text-3xl text-rose-500">error</span>
				<p class="text-sm font-bold text-slate-900 dark:text-white">{loadError}</p>
				<button
					type="button"
					onclick={() => void loadPapi()}
					class="px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
				>
					Coba Lagi
				</button>
			</div>
		</main>
	{:else if stage === 'intro'}
		<TestHeader title="Personality" subtitle="Petunjuk Pengerjaan (90 Pernyataan)" exitHref="/" />

		<main class="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-4 md:px-8 py-6 md:py-12 flex items-center">
			<div class="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
				<!-- Left Illustration -->
				<div class="lg:col-span-6 flex justify-center">
					<div class="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
						<svg viewBox="0 0 420 320" fill="none" class="w-full h-auto text-slate-800 dark:text-slate-100" aria-hidden="true">
							<circle cx="210" cy="160" r="126" fill="rgba(99,102,241,0.08)" />
							<rect x="138" y="56" width="166" height="214" rx="16" transform="rotate(6 138 56)" fill="#4f46e5" />
							<rect x="108" y="56" width="170" height="216" rx="16" transform="rotate(-5 108 56)" fill="rgba(255,255,255,0.96)" stroke="rgba(148,163,184,0.4)" stroke-width="2" />
							<rect x="128" y="82" width="64" height="10" rx="5" transform="rotate(-5 128 82)" fill="#f59e0b" />
							<rect x="130" y="108" width="122" height="8" rx="4" transform="rotate(-5 130 108)" fill="#cbd5e1" />
							<rect x="133" y="130" width="114" height="24" rx="6" transform="rotate(-5 133 130)" fill="#ffffff" stroke="#4f46e5" stroke-width="2.5" />
							<rect x="136" y="168" width="120" height="8" rx="4" transform="rotate(-5 136 168)" fill="#cbd5e1" />
							<rect x="138" y="190" width="106" height="8" rx="4" transform="rotate(-5 138 190)" fill="#cbd5e1" />
							<rect x="64" y="76" width="64" height="44" rx="12" transform="rotate(-8 64 76)" fill="#1e1b4b" />
							<circle cx="96" cy="98" r="10" fill="#10b981" />
							<path d="M91 98L95 102L102 94" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
							<rect x="276" y="182" width="66" height="46" rx="12" transform="rotate(8 276 182)" fill="#4f46e5" />
							<text x="302" y="213" fill="#ffffff" font-family="sans-serif" font-weight="800" font-size="22" transform="rotate(8 302 213)">A</text>
						</svg>
					</div>
				</div>

				<!-- Right Info & Rules -->
				<div class="lg:col-span-6 space-y-5">
					<div class="space-y-2">
						<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
							90 Pernyataan • Tanpa Batas Waktu
						</span>
						<h1 class="text-2xl md:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
							Personality
						</h1>
						<p class="text-xs md:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
							Tes yang mengukur perilaku dan gaya kerja Anda melalui 20 aspek kepribadian kerja seperti kepemimpinan, ambisi kerja, ketelitian, serta kemampuan bersosialisasi di lingkungan perusahaan.
						</p>
					</div>

					<ul class="space-y-2.5 text-xs md:text-sm text-slate-700 dark:text-slate-300">
						{#each [
							'Jumlah soal: 90 pasang pernyataan (pilih A atau B yang paling sesuai).',
							'Tidak ada batas waktu pengerjaan — kerjakan dengan tenang dan jujur.',
							'Tes ini hanya dapat diikuti satu kali setiap 90 Hari.',
							'Pastikan koneksi internet stabil sebelum memulai tes.',
							'Gunakan perangkat yang nyaman untuk mengerjakan seluruh soal.',
							'Pastikan seluruh soal telah dijawab sebelum mengakhiri tes.'
						] as rule}
							<li class="flex items-start gap-2.5">
								<span class="material-symbols-outlined text-indigo-600 dark:text-indigo-400 text-lg mt-0.5 shrink-0 fill">check_circle</span>
								<span>{rule}</span>
							</li>
						{/each}
					</ul>

					<button
						type="button"
						onclick={startTest}
						class="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-black shadow-lg shadow-indigo-600/25 transition-all inline-flex items-center gap-2 cursor-pointer active:scale-95"
					>
						<span>Mulai Tes Personality</span>
						<span class="material-symbols-outlined text-base">arrow_forward</span>
					</button>
				</div>
			</div>
		</main>
	{:else if stage === 'running' && currentQ}
		<TestHeader
			title="Personality"
			subtitle="Pertanyaan {currentQ.num} dari {questions.length}"
			progressBadge="{answeredCount} / {questions.length} Terjawab"
			showFinish={true}
			bind:confirmFinishOpen
			blockNavigation={true}
			onFinish={finishTest}
			{answeredCount}
			totalCount={questions.length}
			itemUnit="pernyataan"
			hasTimer={false}
			exitHref="/"
		/>

		<main class="flex-1 max-w-4xl w-full mx-auto px-3 sm:px-4 md:px-8 py-4 sm:py-6 space-y-4 sm:space-y-5">
			<!-- Top Subheader & Progress Bar -->
			<div class="space-y-2">
				<div class="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
					<span class="text-slate-700 dark:text-slate-200 tabular-nums">
						Pertanyaan {currentQ.num} dari {questions.length}
					</span>
					<button
						type="button"
						aria-expanded={showNavigator}
						aria-controls="papi-navigator-drawer"
						onclick={() => (showNavigator = !showNavigator)}
						class="text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
					>
						<span class="material-symbols-outlined text-base">grid_view</span>
						<span>Navigator {questions.length} Nomor</span>
					</button>
				</div>
				<div
					class="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
					role="progressbar"
					aria-valuenow={answeredCount}
					aria-valuemin={0}
					aria-valuemax={questions.length}
					aria-label="Progres pernyataan terjawab"
				>
					<div
						class="h-full bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full transition-all duration-300"
						style="width: {progressPct}%"
					></div>
				</div>
			</div>

			<!-- Forced-Choice Question Card -->
			<section class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 sm:p-6 md:p-8 shadow-sm space-y-4 sm:space-y-6">
				<p class="text-sm md:text-base font-bold text-slate-900 dark:text-white">
					Pilih salah satu pernyataan yang paling menggambarkan diri Anda:
				</p>

				<div class="space-y-3 sm:space-y-3.5" role="radiogroup" aria-label="Pilihan pernyataan Personality">
					{#each [
						{ choice: 'A' as const, text: currentQ.a },
						{ choice: 'B' as const, text: currentQ.b }
					] as opt}
						{@const isChosen = selectedAnswers[currentQ.num] === opt.choice}
						<button
							type="button"
							role="radio"
							aria-checked={isChosen}
							onclick={() => chooseStatement(opt.choice)}
							class="w-full text-left rounded-2xl border p-3.5 sm:p-4 md:p-5 flex items-center justify-between gap-3 sm:gap-4 transition-all cursor-pointer {isChosen ? 'border-2 border-indigo-500 bg-indigo-50/80 dark:bg-indigo-950/50 shadow-md' : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 hover:border-indigo-300 dark:hover:border-slate-700'}"
						>
							<div class="flex items-start gap-3">
								<span class="w-7 h-7 rounded-xl font-mono text-xs font-black flex items-center justify-center shrink-0 {isChosen ? 'bg-indigo-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}">
									{opt.choice}
								</span>
								<span class="text-xs md:text-sm font-semibold text-slate-800 dark:text-slate-100 leading-relaxed pt-0.5">
									{opt.text}
								</span>
							</div>

							<span class="w-5 h-5 rounded-full shrink-0 {isChosen ? 'border-[6px] border-indigo-600 bg-white' : 'border-2 border-slate-300 dark:border-slate-600'}"></span>
						</button>
					{/each}
				</div>

				<!-- Prev / Next -->
				<div class="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 sm:gap-3">
					<button
						type="button"
						disabled={currentIndex === 0}
						onclick={() => goToQuestion(currentIndex - 1)}
						class="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] sm:text-xs font-bold cursor-pointer"
					>
						<span class="material-symbols-outlined text-base">arrow_back</span>
						<span>Sebelumnya</span>
					</button>

					<button
						type="button"
						onclick={handleNext}
						class="inline-flex items-center gap-1.5 px-4 sm:px-6 py-2.5 rounded-2xl text-white text-[11px] sm:text-xs font-black shadow-md transition-all cursor-pointer {currentIndex === questions.length - 1 && !isAllAnswered
							? 'bg-amber-500 hover:bg-amber-400'
							: 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500'}"
					>
						{#if currentIndex === questions.length - 1 && !isAllAnswered}
							<span class="material-symbols-outlined text-base">edit_note</span>
							<span>Lengkapi Soal Belum Dijawab</span>
						{:else}
							<span>{currentIndex === questions.length - 1 ? 'Selesaikan Tes' : 'Selanjutnya'}</span>
							<span class="material-symbols-outlined text-base">
								{currentIndex === questions.length - 1 ? 'check_circle' : 'arrow_forward'}
							</span>
						{/if}
					</button>
				</div>
			</section>
		</main>

		{#if showNavigator}
			<div
				class="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-end sm:items-stretch sm:justify-end"
				transition:fade={{ duration: 160 }}
			>
				<button
					type="button"
					tabindex="-1"
					aria-label="Tutup navigator"
					onclick={() => (showNavigator = false)}
					class="absolute inset-0 cursor-default"
				></button>

				<div
					bind:this={drawerEl}
					id="papi-navigator-drawer"
					role="dialog"
					aria-modal="true"
					aria-labelledby="papi-nav-title"
					class="papi-drawer-panel relative z-10 w-full max-h-[82vh] rounded-t-3xl sm:w-full sm:max-w-md sm:h-full sm:max-h-none sm:rounded-none sm:rounded-l-3xl bg-white dark:bg-slate-900 border-t sm:border-t-0 sm:border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
				>
					<div class="sm:hidden w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mt-2.5 shrink-0"></div>

					<!-- Drawer Header -->
					<div class="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
						<div>
							<h2 id="papi-nav-title" class="text-sm sm:text-base font-black text-slate-900 dark:text-white">
								Daftar 90 Pertanyaan
							</h2>
							<p class="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
								{answeredCount} terjawab • {unansweredCount} belum
							</p>
						</div>

						<button
							type="button"
							onclick={() => (showNavigator = false)}
							aria-label="Tutup navigator"
							class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
						>
							<span class="material-symbols-outlined text-lg">close</span>
						</button>
					</div>

					<!-- Legend Strip -->
					<div class="px-4 sm:px-5 py-2.5 bg-slate-50/80 dark:bg-slate-950/40 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-600 dark:text-slate-400 shrink-0">
						<span class="inline-flex items-center gap-1.5">
							<span class="w-3 h-3 rounded bg-indigo-600"></span>
							<span>Terjawab</span>
						</span>
						<span class="inline-flex items-center gap-1.5">
							<span class="w-3 h-3 rounded bg-amber-500"></span>
							<span>Aktif</span>
						</span>
						<span class="inline-flex items-center gap-1.5">
							<span class="w-3 h-3 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"></span>
							<span>Belum</span>
						</span>
					</div>

					<!-- Scrollable 90-Number Grid -->
					<div class="flex-1 overflow-y-auto p-4 sm:p-5">
						<div class="grid grid-cols-6 gap-2">
							{#each questions as q, idx}
								{@const ans = selectedAnswers[q.num]}
								{@const isCur = idx === currentIndex}
								<button
									type="button"
									onclick={() => selectQuestionFromNavigator(idx)}
									class="h-10 rounded-xl border font-mono text-xs font-bold tabular-nums flex items-center justify-center cursor-pointer transition-all {isCur
										? 'bg-amber-500 text-white border-amber-500 ring-2 ring-amber-500/30 shadow-sm'
										: ans
											? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-500'
											: 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'}"
								>
									{q.num}{#if ans}<sup class="ml-0.5 text-[10px] font-black">{ans}</sup>{/if}
								</button>
							{/each}
						</div>
					</div>

					{#if unansweredCount > 0}
						<div class="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
							<button
								type="button"
								onclick={jumpToFirstUnanswered}
								class="w-full h-10 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 text-slate-800 dark:text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
							>
								<span class="material-symbols-outlined text-base text-indigo-600 dark:text-indigo-400">
									skip_next
								</span>
								<span>Lompat ke Nomor Belum Dijawab</span>
							</button>
						</div>
					{/if}
				</div>
			</div>
		{/if}
	{:else}
		<TestHeader title="Personality" exitHref="/" exitLabel="Dashboard" />
		<TestCompletionCard
			testTitle="Tes Personality"
			message="Seluruh jawaban Anda telah tercatat dengan aman di sistem BCS Assessment PT Buana Centra Swakarsa untuk proses scoring profil kerja berikutnya."
			summaryLabel="Total Pernyataan Terjawab"
			summaryValue="{Math.max(answeredCount, assessment.getTestProgress('papi').answeredCount)} / {questions.length} Pernyataan"
			isSubmitting={isSubmittingResult}
			{submitError}
			onRetrySubmit={() => void submitCompletedResult()}
		/>
	{/if}
</div>

<style>
	@keyframes papi-slide-up {
		from {
			transform: translateY(100%);
		}
		to {
			transform: translateY(0);
		}
	}

	@keyframes papi-slide-left {
		from {
			transform: translateX(100%);
		}
		to {
			transform: translateX(0);
		}
	}

	.papi-drawer-panel {
		animation: papi-slide-up 220ms cubic-bezier(0.22, 1, 0.36, 1);
	}

	@media (min-width: 640px) {
		.papi-drawer-panel {
			animation: papi-slide-left 220ms cubic-bezier(0.22, 1, 0.36, 1);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.papi-drawer-panel {
			animation: none;
		}
	}
</style>

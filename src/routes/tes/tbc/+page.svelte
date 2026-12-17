<script lang="ts">
	import { onMount } from 'svelte';
	import TestHeader from '$lib/components/TestHeader.svelte';
	import TestCompletionCard from '$lib/components/TestCompletionCard.svelte';
	import { assessmentApi } from '$lib/services/assessmentApi';
	import { assessment } from '$lib/stores/assessment.svelte';
	import type { TbcPackageDto } from '$lib/types/assessment';
	import {
		attachBeforeUnloadGuard,
		computeRemainingSeconds,
		hasOpenDialog,
		readExamAutosave,
		resolveAuthoritativeDeadline,
		startWallClockTicker,
		writeExamAutosave
	} from '$lib/utils/exam';

	type Stage = 'intro' | 'running' | 'completed';

	let pkg = $state<TbcPackageDto | null>(null);
	let loading = $state(true);
	let loadError = $state<string | null>(null);

	let stage = $state<Stage>('intro');
	let activeIndex = $state(0);
	let answers = $state<Record<number, 'A' | 'B' | 'C' | 'D'>>({});
	let confirmFinishOpen = $state(false);
	let endsAt: number | null = null;
	let isSubmittingResult = $state(false);
	let submitError = $state('');
	let pendingCompletedAt = $state<string | null>(null);

	const durationSeconds = $derived(pkg?.durationSeconds ?? 0);
	const questions = $derived(pkg?.items ?? []);
	const currentQ = $derived(questions[activeIndex]);
	const answeredCount = $derived(Object.keys(answers).length);
	const firstUnansweredIndex = $derived.by(() => {
		for (let i = 0; i < questions.length; i++) {
			if (!answers[questions[i].id]) return i;
		}
		return null;
	});
	const isAllAnswered = $derived(firstUnansweredIndex === null);

	async function loadTbc() {
		loading = true;
		loadError = null;
		try {
			const loaded = await assessmentApi.getTbcPackage();
			pkg = loaded;
			assessment.syncServerClock(loaded.serverNow);

			const parsed = readExamAutosave<{
				stage: Stage;
				endsAt: number | null;
				activeIndex: number;
				answers: Record<number, 'A' | 'B' | 'C' | 'D'>;
			}>(assessment.getAutosaveKey('tbc'));

			if (parsed) {
				if (parsed.answers && typeof parsed.answers === 'object') {
					answers = parsed.answers;
				}
				if (typeof parsed.activeIndex === 'number' && loaded.items.length > 0) {
					activeIndex = Math.min(loaded.items.length - 1, Math.max(0, parsed.activeIndex));
				}
				if (typeof parsed.endsAt === 'number' && Number.isFinite(parsed.endsAt)) {
					endsAt = parsed.endsAt;
				}
				if (assessment.isTestCompleted('tbc')) {
					stage = 'completed';
					return;
				}
				if (parsed.stage === 'completed') {
					stage = 'completed';
					void submitCompletedResult();
					return;
				}
				if (parsed.stage === 'running') {
					endsAt = resolveAuthoritativeDeadline({
						expiresAt: loaded.expiresAt,
						durationSeconds: loaded.durationSeconds,
						clockOffsetMs: assessment.serverClockOffsetMs,
						existingDeadline: endsAt
					});
					if (computeRemainingSeconds(endsAt, assessment.getAuthoritativeNow()) <= 0) {
						finishTest();
					} else {
						stage = 'running';
						persistAutosave();
					}
					return;
				}
			}
			if (assessment.isTestCompleted('tbc')) {
				stage = 'completed';
			}
		} catch (err) {
			loadError = err instanceof Error ? err.message : 'Gagal memuat paket soal Kompetensi.';
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void loadTbc();
	});

	$effect(() => {
		if (stage !== 'running') return;
		return startWallClockTicker(
			() => endsAt,
			() => {},
			finishTest,
			500,
			() => assessment.getAuthoritativeNow()
		);
	});

	$effect(() => {
		const shouldProtect = stage === 'running' || isSubmittingResult || Boolean(submitError);
		if (!shouldProtect) return;
		return attachBeforeUnloadGuard(
			() => stage === 'running' || isSubmittingResult || Boolean(submitError)
		);
	});

	$effect(() => {
		if (stage !== 'running') return;
		function onKeyDown(e: KeyboardEvent) {
			if (hasOpenDialog()) return;
			const upper = e.key.toUpperCase();
			if (upper === 'A' || upper === 'B' || upper === 'C' || upper === 'D') {
				e.preventDefault();
				selectOption(upper);
			} else if (e.key === 'ArrowLeft' && activeIndex > 0) {
				e.preventDefault();
				goToQuestion(activeIndex - 1);
			} else if (e.key === 'ArrowRight' && activeIndex < questions.length - 1) {
				e.preventDefault();
				goToQuestion(activeIndex + 1);
			}
		}
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	});

	function persistAutosave() {
		writeExamAutosave(assessment.getAutosaveKey('tbc'), {
			stage,
			endsAt,
			activeIndex,
			answers,
			updatedAt: Date.now()
		});
	}

	function goToQuestion(idx: number) {
		activeIndex = Math.min(questions.length - 1, Math.max(0, idx));
		persistAutosave();
	}

	function startTest() {
		if (assessment.isTestCompleted('tbc')) {
			stage = 'completed';
			return;
		}
		endsAt = resolveAuthoritativeDeadline({
			expiresAt: pkg?.expiresAt,
			durationSeconds,
			clockOffsetMs: assessment.serverClockOffsetMs,
			existingDeadline: endsAt
		});
		if (computeRemainingSeconds(endsAt, assessment.getAuthoritativeNow()) <= 0) {
			finishTest();
			return;
		}
		stage = 'running';
		assessment.setTestProgress('tbc', {
			status: 'in_progress',
			answeredCount,
			totalCount: questions.length
		});
		persistAutosave();
	}

	function selectOption(optKey: 'A' | 'B' | 'C' | 'D') {
		if (!currentQ) return;
		answers = { ...answers, [currentQ.id]: optKey };
		persistAutosave();
		assessment.setTestProgress('tbc', {
			status: 'in_progress',
			answeredCount: Object.keys(answers).length,
			totalCount: questions.length
		});
	}

	async function submitCompletedResult() {
		if (isSubmittingResult || assessment.isTestCompleted('tbc')) return;
		isSubmittingResult = true;
		submitError = '';
		const count = Object.keys(answers).length;
		const summary = `${count}/${questions.length} soal kompetensi terjawab`;
		const completedAt = pendingCompletedAt ?? new Date().toISOString();
		pendingCompletedAt = completedAt;

		try {
			await assessmentApi.submitTestResult({
				testId: 'tbc',
				participantType: assessment.participantType,
				username: assessment.username,
				answeredCount: count,
				totalCount: questions.length,
				answers,
				completedAt,
				summary
			});
			assessment.completeTest(
				'tbc',
				count,
				questions.length,
				summary,
				assessment.participantType,
				answers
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
		stage = 'completed';
		persistAutosave();
		void submitCompletedResult();
	}
</script>

<svelte:head>
	<title>Tes Bidang & Kompetensi (TBC*) | BCS Assessment</title>
</svelte:head>

<div class="min-h-screen flex flex-col">
	{#if loading}
		<TestHeader title="Tes Bidang & Kompetensi (TBC*)" subtitle="Memuat Soal..." exitHref="/" />
		<main class="flex-1 flex items-center justify-center p-6">
			<div class="flex flex-col items-center gap-3 text-slate-500 dark:text-slate-400">
				<span class="material-symbols-outlined text-3xl animate-spin text-indigo-600 dark:text-indigo-400">progress_activity</span>
				<p class="text-xs font-bold">Menyiapkan modul Kompetensi...</p>
			</div>
		</main>
	{:else if loadError}
		<TestHeader title="Tes Bidang & Kompetensi (TBC*)" exitHref="/" />
		<main class="flex-1 flex items-center justify-center p-6">
			<div class="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 text-center space-y-4 shadow-lg">
				<span class="material-symbols-outlined text-3xl text-rose-500">error</span>
				<p class="text-sm font-bold text-slate-900 dark:text-white">{loadError}</p>
				<button
					type="button"
					onclick={() => void loadTbc()}
					class="px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
				>
					Coba Lagi
				</button>
			</div>
		</main>
	{:else if stage === 'intro'}
		<TestHeader title="Tes Bidang & Kompetensi (TBC*)" subtitle="Kompetensi Operasional Logistik, WMS & HSE" exitHref="/" />

		<main class="flex-1 max-w-4xl w-full mx-auto px-3 sm:px-4 md:px-8 py-6 sm:py-10 flex items-center">
			<section class="w-full bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-8 shadow-xl space-y-5 sm:space-y-6">
				<div class="flex items-start sm:items-center gap-3 sm:gap-4">
					<div class="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center shrink-0">
						<span class="material-symbols-outlined text-2xl sm:text-3xl">local_shipping</span>
					</div>
					<div>
						<span class="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
							10 Soal • Memiliki Batas Waktu Pengerjaan
						</span>
						<h1 class="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-1">
							Tes Bidang & Kompetensi (TBC*)
						</h1>
					</div>
				</div>

				<p class="text-xs md:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
					Tes ini mengevaluasi pemahaman praktis Anda mengenai standar operasional logistik terpadu PT Buana Centra Swakarsa, mulai dari prosedur dispatch pelabuhan, pengelolaan gudang (WMS), kepabeanan kawasan berikat, hingga budaya keselamatan kerja K3 & ISO 45001.
				</p>

				<ul class="space-y-2.5 text-xs md:text-sm text-slate-700 dark:text-slate-300">
					{#each [
						'Terdiri dari 10 soal pilihan ganda (A–D) yang memiliki batas waktu pengerjaan.',
						'Anda dapat berpindah nomor soal melalui panel Daftar Soal di sisi kanan.',
						'Setiap pilihan tersimpan otomatis saat Anda memilih jawaban.'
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
					<span>Mulai Tes Kompetensi</span>
					<span class="material-symbols-outlined text-base">arrow_forward</span>
				</button>
			</section>
		</main>
	{:else if stage === 'running' && currentQ}
		<TestHeader
			title="Tes Bidang & Kompetensi (TBC*)"
			subtitle="Operasional Logistik & HSE"
			progressBadge="{answeredCount} / {questions.length} Terjawab"
			showFinish={true}
			bind:confirmFinishOpen
			blockNavigation={true}
			onFinish={finishTest}
			{answeredCount}
			totalCount={questions.length}
			itemUnit="soal"
			exitHref="/"
		/>

		<main class="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-4 md:px-8 py-4 sm:py-6">
			<div class="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
				<section class="lg:col-span-8 bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4 sm:space-y-6">
					<div class="flex flex-wrap items-center justify-between gap-2 sm:gap-3 pb-3.5 sm:pb-4 border-b border-slate-100 dark:border-slate-800">
						<h1 class="text-base sm:text-lg font-black text-slate-900 dark:text-white">
							Soal Nomor {activeIndex + 1} dari {questions.length}
						</h1>
						<span class="px-3 py-1 rounded-xl text-[11px] font-black bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 shrink-0">
							{currentQ.category}
						</span>
					</div>

					<p class="text-sm md:text-base font-bold text-slate-800 dark:text-slate-100 leading-relaxed">
						{currentQ.question}
					</p>

					<div class="space-y-2.5 sm:space-y-3" role="radiogroup" aria-label="Pilihan jawaban TBC">
						{#each currentQ.options as opt}
							{@const isSelected = answers[currentQ.id] === opt.key}
							<button
								type="button"
								role="radio"
								aria-checked={isSelected}
								onclick={() => selectOption(opt.key)}
								class="w-full text-left rounded-2xl border p-3.5 sm:p-4 flex items-start gap-3 transition-all cursor-pointer {isSelected ? 'border-2 border-indigo-500 bg-indigo-50/80 dark:bg-indigo-950/50 shadow-sm' : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 hover:border-indigo-300 dark:hover:border-slate-700'}"
							>
								<span class="w-7 h-7 rounded-xl font-mono text-xs font-black flex items-center justify-center shrink-0 {isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}">
									{opt.key}
								</span>
								<span class="text-xs md:text-sm font-medium text-slate-800 dark:text-slate-100 leading-relaxed pt-0.5">
									{opt.text}
								</span>
							</button>
						{/each}
					</div>

					<div class="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 sm:gap-3">
						<button
							type="button"
							disabled={activeIndex === 0}
							onclick={() => goToQuestion(activeIndex - 1)}
							class="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] sm:text-xs font-bold cursor-pointer"
						>
							<span class="material-symbols-outlined text-base">arrow_back</span>
							<span>Sebelumnya</span>
						</button>

						{#if activeIndex < questions.length - 1}
							<button
								type="button"
								onclick={() => goToQuestion(activeIndex + 1)}
								class="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] sm:text-xs font-bold shadow-md cursor-pointer"
							>
								<span>Berikutnya</span>
								<span class="material-symbols-outlined text-base">arrow_forward</span>
							</button>
						{:else if !isAllAnswered && firstUnansweredIndex !== null}
							<button
								type="button"
								onclick={() => goToQuestion(firstUnansweredIndex)}
								class="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-white text-[11px] sm:text-xs font-bold shadow-md transition-all cursor-pointer"
							>
								<span class="material-symbols-outlined text-base">edit_note</span>
								<span>Lengkapi Soal Belum Dijawab</span>
							</button>
						{:else}
							<button
								type="button"
								onclick={() => (confirmFinishOpen = true)}
								class="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-[11px] sm:text-xs font-black shadow-md cursor-pointer"
							>
								<span class="material-symbols-outlined text-base">check_circle</span>
								<span>Selesaikan Tes</span>
							</button>
						{/if}
					</div>
				</section>

				<aside class="lg:col-span-4 bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<h2 class="text-sm font-black text-slate-900 dark:text-white">Daftar Soal Kompetensi</h2>
						<div class="flex items-center gap-2.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
							<span class="inline-flex items-center gap-1">
								<span class="w-2.5 h-2.5 rounded-sm bg-indigo-600"></span>Terjawab
							</span>
							<span class="inline-flex items-center gap-1">
								<span class="w-2.5 h-2.5 rounded-sm bg-amber-500"></span>Aktif
							</span>
						</div>
					</div>
					<div class="grid grid-cols-5 gap-1.5 sm:gap-2">
						{#each questions as q, idx}
							{@const ans = answers[q.id]}
							{@const isAct = idx === activeIndex}
							<button
								type="button"
								onclick={() => goToQuestion(idx)}
								class="h-10 rounded-xl border font-mono text-xs font-bold tabular-nums flex items-center justify-center cursor-pointer transition-all {isAct ? 'bg-amber-500 text-white border-amber-500 ring-2 ring-amber-500/30 shadow-sm' : ans ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'}"
							>
								{idx + 1}{#if ans}<sup class="ml-0.5 text-[10px] font-black">{ans}</sup>{/if}
							</button>
						{/each}
					</div>
				</aside>
			</div>
		</main>
	{:else}
		<TestHeader title="Tes Bidang & Kompetensi (TBC*)" exitHref="/" exitLabel="Dashboard" />
		<TestCompletionCard
			testTitle="Tes Bidang & Kompetensi (TBC*)"
			message="Seluruh jawaban Anda telah tercatat dengan aman di sistem BCS Assessment PT Buana Centra Swakarsa untuk proses scoring kompetensi berikutnya."
			summaryLabel="Total Soal Terjawab"
			summaryValue="{Math.max(answeredCount, assessment.getTestProgress('tbc').answeredCount)} / {questions.length} Soal"
			isSubmitting={isSubmittingResult}
			{submitError}
			onRetrySubmit={() => void submitCompletedResult()}
		/>
	{/if}
</div>

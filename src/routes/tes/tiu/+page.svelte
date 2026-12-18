<script lang="ts">
	import { onMount } from 'svelte';
	import TestHeader from '$lib/components/TestHeader.svelte';
	import TestCompletionCard from '$lib/components/TestCompletionCard.svelte';
	import TiuPracticeCard from '$lib/components/TiuPracticeCard.svelte';
	import VisualStimulus from '$lib/components/VisualStimulus.svelte';
	import { getTiuPracticeItems } from '$lib/data/tiu';
	import { assessmentApi } from '$lib/services/assessmentApi';
	import { assessment } from '$lib/stores/assessment.svelte';
	import type { TiuPackageDto } from '$lib/types/assessment';
	import {
		attachBeforeUnloadGuard,
		computeRemainingSeconds,
		hasOpenDialog,
		readExamAutosave,
		resolveAuthoritativeDeadline,
		startWallClockTicker,
		writeExamAutosave
	} from '$lib/utils/exam';

	type Stage = 'intro' | 'practice' | 'running' | 'completed';

	let pkg = $state<TiuPackageDto | null>(null);
	let loading = $state(true);
	let loadError = $state<string | null>(null);

	let stage = $state<Stage>('intro');
	let activeIndex = $state(0);
	let answers = $state<Record<number, 'A' | 'B' | 'C' | 'D' | 'E'>>({});
	let practiceAnswers = $state<Record<string, 'A' | 'B' | 'C' | 'D' | 'E'>>({});
	let confirmFinishOpen = $state(false);
	let endsAt: number | null = null;
	let isSubmittingResult = $state(false);
	let submitError = $state('');
	let pendingCompletedAt = $state<string | null>(null);
	let isStartingTest = $state(false);
	let startError = $state('');

	const durationSeconds = $derived(pkg?.durationSeconds ?? 0);
	const items = $derived(pkg?.items ?? []);
	const practices = $derived(pkg?.practices ?? getTiuPracticeItems());
	const practiceAnsweredCount = $derived(
		practices.filter((p) => Boolean(practiceAnswers[p.id])).length
	);
	const totalQuestions = $derived(items.length || pkg?.totalQuestions || 0);
	const currentQ = $derived(items[activeIndex]);
	const answeredCount = $derived(Object.keys(answers).length);
	const firstUnansweredIndex = $derived.by(() => {
		for (let i = 0; i < totalQuestions; i++) {
			if (!answers[i]) return i;
		}
		return null;
	});
	const isAllAnswered = $derived(firstUnansweredIndex === null);

	async function loadTiu() {
		loading = true;
		loadError = null;
		try {
			const loaded = await assessmentApi.getTiuPackage();
			pkg = loaded;
			assessment.syncServerClock(loaded.serverNow);

			const parsed = readExamAutosave<{
				stage: Stage;
				endsAt: number | null;
				activeIndex: number;
				answers: Record<number, 'A' | 'B' | 'C' | 'D' | 'E'>;
			}>(assessment.getAutosaveKey('tiu'));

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
				if (assessment.isTestCompleted('tiu')) {
					stage = 'completed';
					return;
				}
				if (parsed.stage === 'completed') {
					stage = 'completed';
					void submitCompletedResult();
					return;
				}
				if (parsed.stage === 'practice') {
					stage = 'practice';
					persistAutosave();
					return;
				}
				if (parsed.stage === 'running') {
					let serverExpiresAt = loaded.expiresAt;
					if (!serverExpiresAt) {
						const started = await assessmentApi.startTest('tiu');
						assessment.syncServerClock(started.serverNow);
						pkg = {
							...loaded,
							serverNow: started.serverNow,
							expiresAt: started.expiresAt
						};
						serverExpiresAt = started.expiresAt;
					}
					endsAt = resolveAuthoritativeDeadline({
						expiresAt: serverExpiresAt,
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
			if (assessment.isTestCompleted('tiu')) {
				stage = 'completed';
			}
		} catch (err) {
			loadError = err instanceof Error ? err.message : 'Gagal memuat paket soal Cognitive.';
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void loadTiu();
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
			if (upper === 'A' || upper === 'B' || upper === 'C' || upper === 'D' || upper === 'E') {
				e.preventDefault();
				selectOption(upper);
			} else if (e.key === 'ArrowLeft' && activeIndex > 0) {
				e.preventDefault();
				goToQuestion(activeIndex - 1);
			} else if (e.key === 'ArrowRight' && activeIndex < totalQuestions - 1) {
				e.preventDefault();
				goToQuestion(activeIndex + 1);
			}
		}
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	});

	function persistAutosave() {
		writeExamAutosave(assessment.getAutosaveKey('tiu'), {
			stage,
			endsAt,
			activeIndex,
			answers,
			updatedAt: Date.now()
		});
	}

	function scrollToTop() {
		if (typeof window !== 'undefined') {
			window.scrollTo({ top: 0, behavior: 'smooth' });
		}
	}

	function enterPractice() {
		startError = '';
		if (assessment.isTestCompleted('tiu')) {
			stage = 'completed';
			return;
		}
		if (endsAt !== null) {
			void startTest();
			return;
		}
		stage = 'practice';
		persistAutosave();
		scrollToTop();
	}

	function pickPracticeOption(practiceId: string, optKey: 'A' | 'B' | 'C' | 'D' | 'E') {
		practiceAnswers = { ...practiceAnswers, [practiceId]: optKey };
	}

	function goToQuestion(idx: number) {
		activeIndex = Math.min(totalQuestions - 1, Math.max(0, idx));
		persistAutosave();
	}

	async function startTest() {
		if (isStartingTest) return;
		if (assessment.isTestCompleted('tiu')) {
			stage = 'completed';
			return;
		}
		isStartingTest = true;
		startError = '';
		try {
			const res = await assessmentApi.startTest('tiu');
			assessment.syncServerClock(res.serverNow);
			if (pkg) {
				pkg = {
					...pkg,
					serverNow: res.serverNow,
					expiresAt: res.expiresAt
				};
			}
			endsAt = resolveAuthoritativeDeadline({
				expiresAt: res.expiresAt,
				durationSeconds,
				clockOffsetMs: assessment.serverClockOffsetMs,
				existingDeadline: endsAt
			});
			if (computeRemainingSeconds(endsAt, assessment.getAuthoritativeNow()) <= 0) {
				finishTest();
				return;
			}
			stage = 'running';
			assessment.setTestProgress('tiu', {
				status: 'in_progress',
				answeredCount,
				totalCount: totalQuestions
			});
			persistAutosave();
			scrollToTop();
		} catch (err) {
			startError =
				err instanceof Error ? err.message : 'Gagal memulai tes. Silakan coba lagi.';
		} finally {
			isStartingTest = false;
		}
	}

	function selectOption(optKey: 'A' | 'B' | 'C' | 'D' | 'E') {
		answers = { ...answers, [activeIndex]: optKey };
		persistAutosave();
		assessment.setTestProgress('tiu', {
			status: 'in_progress',
			answeredCount: Object.keys(answers).length,
			totalCount: totalQuestions
		});
	}

	async function submitCompletedResult() {
		if (isSubmittingResult || assessment.isTestCompleted('tiu')) return;
		isSubmittingResult = true;
		submitError = '';
		const count = Object.keys(answers).length;
		const summary = `${count}/${totalQuestions} soal terjawab`;
		const completedAt = pendingCompletedAt ?? new Date().toISOString();
		pendingCompletedAt = completedAt;

		try {
			await assessmentApi.submitTestResult({
				testId: 'tiu',
				participantType: assessment.participantType,
				username: assessment.username,
				answeredCount: count,
				totalCount: totalQuestions,
				answers,
				completedAt,
				summary
			});
			assessment.completeTest(
				'tiu',
				count,
				totalQuestions,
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
	<title>Cognitive | BCS Assessment</title>
</svelte:head>

<div class="min-h-screen flex flex-col">
	{#if loading}
		<TestHeader title="Cognitive" subtitle="Memuat Paket Soal..." exitHref="/" />
		<main class="flex-1 flex items-center justify-center p-6">
			<div class="flex flex-col items-center gap-3 text-slate-500 dark:text-slate-400">
				<span class="material-symbols-outlined text-3xl animate-spin text-indigo-600 dark:text-indigo-400">progress_activity</span>
				<p class="text-xs font-bold">Menyiapkan modul Cognitive...</p>
			</div>
		</main>
	{:else if loadError}
		<TestHeader title="Cognitive" exitHref="/" />
		<main class="flex-1 flex items-center justify-center p-6">
			<div class="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 text-center space-y-4 shadow-lg">
				<span class="material-symbols-outlined text-3xl text-rose-500">error</span>
				<p class="text-sm font-bold text-slate-900 dark:text-white">{loadError}</p>
				<button
					type="button"
					onclick={() => void loadTiu()}
					class="px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
				>
					Coba Lagi
				</button>
			</div>
		</main>
	{:else if stage === 'intro'}
		<TestHeader title="Cognitive" subtitle="Petunjuk Pengerjaan" exitHref="/" />

		<main class="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-4 md:px-8 py-8 md:py-12 flex items-center">
			<div class="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
				<!-- Left: TIU Analogy Board Illustration -->
				<div class="lg:col-span-6 flex items-center justify-center">
					<div class="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
						<svg viewBox="0 0 420 300" fill="none" class="w-full h-auto text-slate-800 dark:text-slate-100" aria-hidden="true">
							<rect x="20" y="20" width="380" height="260" rx="20" fill="rgba(99,102,241,0.06)" stroke="rgba(99,102,241,0.35)" stroke-width="2" />
							<rect x="20" y="20" width="380" height="40" rx="16" fill="#4f46e5" />
							<circle cx="46" cy="40" r="5" fill="#fbbf24" />
							<circle cx="64" cy="40" r="5" fill="#c7d2fe" />
							<text x="84" y="44" fill="#ffffff" font-family="sans-serif" font-weight="700" font-size="12">CONTOH ANALOGI POLA COGNITIVE</text>

							<!-- Row 1 -->
							<rect x="44" y="80" width="70" height="64" rx="12" fill="rgba(148,163,184,0.12)" stroke="currentColor" stroke-opacity="0.25" stroke-width="1.5" />
							<rect x="64" y="97" width="30" height="30" rx="5" fill="#6366f1" />
							<polygon points="79,103 87,120 71,120" fill="#fbbf24" />

							<path d="M126 112H154" stroke="#6366f1" stroke-width="3" stroke-linecap="round" />
							<path d="M148 106L156 112L148 118" stroke="#6366f1" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />

							<rect x="166" y="80" width="70" height="64" rx="12" fill="rgba(148,163,184,0.12)" stroke="currentColor" stroke-opacity="0.25" stroke-width="1.5" />
							<g transform="translate(201 112) rotate(45)">
								<rect x="-14" y="-14" width="28" height="28" rx="4" fill="#6366f1" />
							</g>
							<polygon points="210,112 195,120 195,104" fill="#fbbf24" />

							<rect x="256" y="92" width="120" height="40" rx="10" fill="rgba(99,102,241,0.15)" stroke="#6366f1" stroke-width="1.5" />
							<text x="316" y="116" text-anchor="middle" fill="#6366f1" font-family="sans-serif" font-weight="800" font-size="11">CONTOH POLA</text>

							<!-- Row 2 -->
							<rect x="44" y="168" width="70" height="68" rx="12" fill="rgba(148,163,184,0.12)" stroke="currentColor" stroke-opacity="0.25" stroke-width="1.5" />
							<circle cx="79" cy="202" r="18" fill="currentColor" />
							<circle cx="79" cy="193" r="6" fill="#fbbf24" />

							<path d="M126 202H154" stroke="#6366f1" stroke-width="3" stroke-linecap="round" />
							<path d="M148 196L156 202L148 208" stroke="#6366f1" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />

							<rect x="166" y="168" width="70" height="68" rx="12" fill="rgba(245,158,11,0.12)" stroke="#f59e0b" stroke-width="2" stroke-dasharray="5 3" />
							<text x="201" y="213" text-anchor="middle" fill="#f59e0b" font-family="monospace" font-weight="800" font-size="30">?</text>

							<g transform="translate(268 172)">
								<rect x="0" y="0" width="42" height="28" rx="8" fill="rgba(148,163,184,0.15)" stroke="currentColor" stroke-opacity="0.3" />
								<text x="21" y="18" text-anchor="middle" fill="currentColor" font-family="sans-serif" font-weight="700" font-size="12">A</text>
								<rect x="50" y="0" width="42" height="28" rx="8" fill="#6366f1" />
								<text x="71" y="18" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-weight="700" font-size="12">B</text>
								<rect x="0" y="36" width="42" height="28" rx="8" fill="rgba(148,163,184,0.15)" stroke="currentColor" stroke-opacity="0.3" />
								<text x="21" y="54" text-anchor="middle" fill="currentColor" font-family="sans-serif" font-weight="700" font-size="12">C</text>
								<rect x="50" y="36" width="42" height="28" rx="8" fill="rgba(148,163,184,0.15)" stroke="currentColor" stroke-opacity="0.3" />
								<text x="71" y="54" text-anchor="middle" fill="currentColor" font-family="sans-serif" font-weight="700" font-size="12">D</text>
							</g>
						</svg>
					</div>
				</div>

				<!-- Right: Instructions & Start CTA -->
				<div class="lg:col-span-6 space-y-6">
					<div class="space-y-2">
						<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
							{totalQuestions} Soal • Memiliki Batas Waktu Pengerjaan
						</span>
						<h1 class="text-2xl md:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
							Cognitive
						</h1>
						<p class="text-xs md:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
							Pada tes ini, Anda akan melihat beberapa gambar. Tugas Anda adalah mencari gambar yang tepat sesuai dengan perubahan pada gambar yang diberikan.
						</p>
					</div>

					<ul class="space-y-3 text-xs md:text-sm text-slate-700 dark:text-slate-300">
						{#each [
							'Sebelum memulai tes inti, Anda akan masuk ke halaman contoh dan soal latihan terlebih dahulu.',
							'Amati perubahan pada gambar pertama ke kedua, lalu gunakan aturan yang sama untuk menentukan gambar berikutnya.',
							`Seluruh ${totalQuestions} soal utama (nomor 1 hingga ${totalQuestions}) dihitung dalam penilaian.`,
							'Pilih jawaban yang paling tepat (A–E) untuk setiap soal dan kerjakan secara mandiri.',
							'Kerjakan dengan teliti — tes ini memiliki batas waktu pengerjaan dan akan otomatis tersubmit saat waktu habis.'
						] as rule}
							<li class="flex items-start gap-2.5">
								<span class="material-symbols-outlined text-indigo-600 dark:text-indigo-400 text-lg mt-0.5 shrink-0 fill">check_circle</span>
								<span>{rule}</span>
							</li>
						{/each}
					</ul>

					<div class="pt-2 flex items-center gap-3">
						<button
							type="button"
							onclick={enterPractice}
							class="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-black shadow-lg shadow-indigo-600/25 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
						>
							<span>Mulai Tes Cognitive</span>
							<span class="material-symbols-outlined text-base">arrow_forward</span>
						</button>
					</div>
				</div>
			</div>
		</main>
	{:else if stage === 'practice'}
		<TestHeader title="Cognitive" subtitle="Contoh & Latihan" exitHref="/" />

		<main class="flex-1 max-w-4xl w-full mx-auto px-3 sm:px-4 md:px-8 py-5 sm:py-8 space-y-6">
			<!-- Practice Page Header -->
			<section class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-sm space-y-1.5">
				<div class="flex flex-wrap items-center gap-2">
					<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
						Contoh &amp; Latihan
					</span>
				</div>
				<h1 class="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
					Pahami Contoh &amp; Coba Latihan
				</h1>
				<p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
					Pelajari contoh berikut dan kerjakan soal latihan untuk melihat jawaban benar beserta pembahasannya sebelum memulai <strong>{totalQuestions} soal</strong>.
				</p>
			</section>

			<!-- Example Section -->
			{#if pkg?.example}
				<section class="space-y-2.5">
					<div class="flex items-center justify-between px-1">
						<h2 class="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
							Petunjuk &amp; Contoh Soal
						</h2>
					</div>

					<article class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4">
						<div class="flex flex-wrap items-center justify-between gap-2">
							<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-black tracking-wide bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/70">
								Contoh Soal
							</span>
						</div>

						<p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
							{pkg.example.prompt}
						</p>

						<div class="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-2.5 sm:p-4 select-none space-y-4">
							<div class="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 items-center">
								{#each pkg.example.stimuli as stim, sIdx}
									{@const isTarget = sIdx === pkg.example.questionIndex}
									<div class="flex flex-col items-center gap-1">
										<div class="w-full rounded-xl sm:rounded-2xl border-2 p-2 flex items-center justify-center [&_svg]:h-16 sm:[&_svg]:h-20 {isTarget ? 'border-dashed border-amber-500 bg-amber-50/70 dark:bg-amber-950/30' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'}">
											<VisualStimulus media={stim} imgClass="w-full h-16 sm:h-20 object-contain select-none" />
										</div>
										<span class="font-mono text-[11px] font-black text-slate-600 dark:text-slate-300">({sIdx + 1})</span>
									</div>
								{/each}
							</div>

							{#if pkg.example.options.length > 0}
								<div class="border-t border-slate-200/70 dark:border-slate-800 pt-4 space-y-2.5">
									<p class="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
										Pilihan Jawaban Contoh (A–E)
									</p>
									<div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 sm:gap-3">
										{#each pkg.example.options as opt}
											{@const isCorrect = pkg.example.correctKey === opt.key}
											<div
												class="flex flex-col items-center gap-1.5 rounded-xl border p-2 sm:p-2.5 [&_svg]:h-14 sm:[&_svg]:h-16 {isCorrect
													? 'border-emerald-400 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/35 ring-1 ring-emerald-400/40'
													: 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'}"
											>
												<VisualStimulus media={opt.media} imgClass="w-full h-14 sm:h-16 object-contain select-none" />
												<span
													class="px-2.5 py-0.5 rounded-full text-[11px] font-black {isCorrect
														? 'bg-emerald-600 text-white'
														: 'bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}"
												>
													Pilihan {opt.key}
												</span>
											</div>
										{/each}
									</div>
								</div>
							{/if}
						</div>

						<p class="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-xl px-3 py-2 inline-flex items-start gap-1.5 leading-snug">
							<span class="material-symbols-outlined text-sm mt-0.5 shrink-0">lightbulb</span>
							<span>{pkg.example.answerHint}</span>
						</p>
					</article>
				</section>
			{/if}

			<!-- Interactive Practice Questions -->
			{#if practices.length > 0}
				<section class="space-y-4">
					<div class="flex items-center justify-between px-1">
						<h2 class="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
							Soal Latihan
						</h2>
						<span class="text-xs font-bold text-indigo-600 dark:text-indigo-400">
							{practiceAnsweredCount} / {practices.length} Dijawab
						</span>
					</div>

					<div class="space-y-4">
						{#each practices as practice (practice.id)}
							<TiuPracticeCard
								{practice}
								selectedKey={practiceAnswers[practice.id]}
								onPick={(key) => pickPracticeOption(practice.id, key)}
							/>
						{/each}
					</div>
				</section>
			{/if}

			<!-- Start Core Test CTA -->
			<section class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-sm space-y-3">
				<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
					<div class="flex items-start gap-3">
						<span class="material-symbols-outlined text-indigo-600 dark:text-indigo-400 text-xl mt-0.5 shrink-0 fill">timer</span>
						<div class="space-y-0.5">
							<p class="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
								Siap mengerjakan tes inti?
							</p>
							<p class="text-xs text-slate-500 dark:text-slate-400">
								Waktu pengerjaan untuk {totalQuestions} soal akan langsung berjalan begitu Anda menekan tombol di samping.
							</p>
						</div>
					</div>

					<button
						type="button"
						disabled={isStartingTest}
						onclick={() => void startTest()}
						class="w-full sm:w-auto shrink-0 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-black shadow-lg shadow-indigo-600/25 transition-all inline-flex items-center justify-center gap-2 cursor-pointer active:scale-95"
					>
						<span>{isStartingTest ? 'Memulai...' : 'Mulai Tes'}</span>
						<span class="material-symbols-outlined text-base">arrow_forward</span>
					</button>
				</div>

				{#if startError}
					<p class="text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-xl px-3.5 py-2.5">
						{startError}
					</p>
				{/if}
			</section>
		</main>
	{:else if stage === 'running' && currentQ}
		<TestHeader
			title="Cognitive"
			subtitle="Analogi & Penalaran Pola Gambar"
			progressBadge="{answeredCount} / {totalQuestions} Terjawab"
			showFinish={true}
			bind:confirmFinishOpen
			blockNavigation={true}
			onFinish={finishTest}
			{answeredCount}
			totalCount={totalQuestions}
			itemUnit="soal"
			exitHref="/"
		/>

		<main class="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 md:px-8 py-4 sm:py-6">
			<div class="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
				<!-- Left Main Question Card -->
				<section aria-label="Area soal Cognitive" class="lg:col-span-8 bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4 sm:space-y-6">
					<!-- Header -->
					<div class="flex flex-wrap items-center justify-between gap-2 sm:gap-3 pb-3.5 sm:pb-4 border-b border-slate-100 dark:border-slate-800">
						<h1 class="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
							Soal Nomor {activeIndex + 1} dari {totalQuestions}
						</h1>
						<span class="shrink-0 px-3 py-1 rounded-xl text-[11px] font-black bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
							{currentQ.category}
						</span>
					</div>

					<!-- Stimulus Row (1) -> (2) = (3) -> (4) -->
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<div
						oncontextmenu={(e) => e.preventDefault()}
						class="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-2.5 sm:p-4 select-none"
					>
						<div class="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 items-center">
							{#each currentQ.stimuli as stim, sIdx}
								{@const isTarget = sIdx === currentQ.questionIndex}
								<div class="flex flex-col items-center gap-1 sm:gap-1.5">
									<div class="w-full rounded-xl sm:rounded-2xl border-2 p-2 sm:p-2.5 flex items-center justify-center [&_svg]:h-20 sm:[&_svg]:h-24 {isTarget ? 'border-dashed border-amber-500 bg-amber-50/70 dark:bg-amber-950/30' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'}">
										<VisualStimulus media={stim} imgClass="w-full h-20 sm:h-24 object-contain select-none" />
									</div>
									<span class="font-mono text-[11px] sm:text-xs font-black text-slate-600 dark:text-slate-300">
										({sIdx + 1})
									</span>
								</div>
							{/each}
						</div>
					</div>

					<!-- Visual Options A-E -->
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<div oncontextmenu={(e) => e.preventDefault()} class="space-y-2.5 sm:space-y-3 select-none">
						<div class="flex items-center justify-between text-xs">
							<span class="font-bold text-slate-800 dark:text-slate-200">Pilihan Jawaban</span>
						</div>

						<div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 sm:gap-3" role="radiogroup" aria-label="Pilihan gambar Cognitive">
							{#each currentQ.options as opt}
								{@const isSelected = answers[activeIndex] === opt.key}
								<button
									type="button"
									role="radio"
									aria-checked={isSelected}
									onclick={() => selectOption(opt.key)}
									class="flex flex-col items-center gap-1.5 sm:gap-2 rounded-xl sm:rounded-2xl border p-2 sm:p-3 [&_svg]:h-20 sm:[&_svg]:h-24 transition-all cursor-pointer {isSelected ? 'border-indigo-500 bg-indigo-50/80 dark:bg-indigo-950/50 ring-2 ring-indigo-500/30 shadow-md' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'}"
								>
									<VisualStimulus media={opt.media} imgClass="w-full h-20 sm:h-24 object-contain select-none" />
									<span class="px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-[11px] font-black {isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}">
										Pilihan {opt.key}
									</span>
								</button>
							{/each}
						</div>
					</div>

					<!-- Bottom Navigation -->
					<div class="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 sm:gap-3">
						<button
							type="button"
							disabled={activeIndex === 0}
							onclick={() => goToQuestion(activeIndex - 1)}
							class="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] sm:text-xs font-bold transition-all cursor-pointer"
						>
							<span class="material-symbols-outlined text-base">arrow_back</span>
							<span>Sebelumnya</span>
						</button>

						{#if activeIndex < totalQuestions - 1}
							<button
								type="button"
								onclick={() => goToQuestion(activeIndex + 1)}
								class="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] sm:text-xs font-bold shadow-md transition-all cursor-pointer"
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
								class="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-[11px] sm:text-xs font-black shadow-md transition-all cursor-pointer"
							>
								<span class="material-symbols-outlined text-base">check_circle</span>
								<span>Selesaikan Tes</span>
							</button>
						{/if}
					</div>
				</section>

				<!-- Right Sidebar: Tipe Soal & Question Grid -->
				<aside class="lg:col-span-4 space-y-4 sm:space-y-5">
					<div class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 sm:p-5 shadow-sm space-y-2.5">
						<span class="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Tipe Soal</span>
						<div class="px-4 py-2.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 text-center">
							<span class="text-sm font-black text-indigo-700 dark:text-indigo-300">Cognitive</span>
						</div>
					</div>

					<div class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
						<div class="flex items-center justify-between">
							<h2 class="text-sm font-black text-slate-900 dark:text-white">Daftar Soal</h2>
							<div class="flex items-center gap-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
								<span class="inline-flex items-center gap-1">
									<span class="w-2.5 h-2.5 rounded-sm bg-indigo-600"></span>Terjawab
								</span>
								<span class="inline-flex items-center gap-1">
									<span class="w-2.5 h-2.5 rounded-sm bg-amber-500"></span>Aktif
								</span>
							</div>
						</div>

						<div class="grid grid-cols-5 sm:grid-cols-7 lg:grid-cols-5 gap-1.5 sm:gap-2">
							{#each items as _, idx}
								{@const ans = answers[idx]}
								{@const isActive = idx === activeIndex}
								<button
									type="button"
									onclick={() => goToQuestion(idx)}
									class="h-10 rounded-xl border font-mono text-xs font-bold tabular-nums flex items-center justify-center transition-all cursor-pointer {isActive ? 'bg-amber-500 text-white border-amber-500 ring-2 ring-amber-500/30 shadow-sm' : ans ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'}"
								>
									{idx + 1}{#if ans}<sup class="ml-0.5 text-[10px] font-black">{ans}</sup>{/if}
								</button>
							{/each}
						</div>
					</div>
				</aside>
			</div>
		</main>
	{:else}
		<TestHeader title="Cognitive" exitHref="/" exitLabel="Dashboard" />
		<TestCompletionCard
			testTitle="Tes Cognitive"
			message="Seluruh jawaban Anda telah berhasil dikirim dan tersimpan dengan aman di sistem BCS Assessment PT Buana Centra Swakarsa untuk proses scoring berikutnya."
			summaryLabel="Total Soal Terjawab"
			summaryValue="{Math.max(answeredCount, assessment.getTestProgress('tiu').answeredCount)} / {totalQuestions} Soal"
			isSubmitting={isSubmittingResult}
			{submitError}
			onRetrySubmit={() => void submitCompletedResult()}
		/>
	{/if}
</div>

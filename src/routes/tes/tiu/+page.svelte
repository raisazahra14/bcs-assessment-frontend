<script lang="ts">
	import { onMount } from 'svelte';
	import TestHeader from '$lib/components/TestHeader.svelte';
	import TestCompletionCard from '$lib/components/TestCompletionCard.svelte';
	import SafeSvg from '$lib/components/SafeSvg.svelte';
	import { TIU_DURATION_SECONDS, TIU_QUESTIONS, TIU_TOTAL_QUESTIONS } from '$lib/data/tiu';
	import { assessment } from '$lib/stores/assessment.svelte';
	import {
		attachBeforeUnloadGuard,
		computeRemainingSeconds,
		createDeadlineTimestamp,
		readExamAutosave,
		startWallClockTicker,
		writeExamAutosave
	} from '$lib/utils/exam';

	type Stage = 'intro' | 'running' | 'completed';

	let stage = $state<Stage>('intro');
	let activeIndex = $state(0);
	let answers = $state<Record<number, 'A' | 'B' | 'C' | 'D' | 'E'>>({});
	let secondsLeft = $state(TIU_DURATION_SECONDS);
	let endsAt: number | null = null;

	const currentQ = $derived(TIU_QUESTIONS[activeIndex]);
	const answeredCount = $derived(Object.keys(answers).length);

	onMount(() => {
		const parsed = readExamAutosave<{
			stage: Stage;
			endsAt: number | null;
			activeIndex: number;
			answers: Record<number, 'A' | 'B' | 'C' | 'D' | 'E'>;
		}>('bcs_tiu_autosave');
		if (parsed) {
			if (parsed.answers && typeof parsed.answers === 'object') {
				answers = parsed.answers;
			}
			if (typeof parsed.activeIndex === 'number') {
				activeIndex = Math.min(TIU_TOTAL_QUESTIONS - 1, Math.max(0, parsed.activeIndex));
			}
			if (typeof parsed.endsAt === 'number' && Number.isFinite(parsed.endsAt)) {
				const savedEndsAt: number = parsed.endsAt;
				endsAt = savedEndsAt;
				secondsLeft = computeRemainingSeconds(savedEndsAt);
			}
			if (parsed.stage === 'completed') {
				stage = 'completed';
			} else if (parsed.stage === 'running') {
				if (endsAt === null) {
					endsAt = createDeadlineTimestamp(TIU_DURATION_SECONDS);
					secondsLeft = TIU_DURATION_SECONDS;
				}
				if (secondsLeft <= 0) {
					finishTest();
				} else {
					stage = 'running';
					persistAutosave();
				}
			}
		}
		if (assessment.isTestCompleted('tiu')) {
			stage = 'completed';
		}
	});

	$effect(() => {
		if (stage !== 'running') return;
		return startWallClockTicker(
			() => endsAt,
			(rem) => {
				secondsLeft = rem;
			},
			finishTest
		);
	});

	$effect(() => {
		if (stage !== 'running') return;
		return attachBeforeUnloadGuard(() => stage === 'running');
	});

	function persistAutosave() {
		writeExamAutosave('bcs_tiu_autosave', {
			stage,
			endsAt,
			activeIndex,
			answers,
			updatedAt: Date.now()
		});
	}

	function startTest() {
		if (assessment.isTestCompleted('tiu')) {
			stage = 'completed';
			return;
		}
		if (endsAt === null) {
			endsAt = createDeadlineTimestamp(TIU_DURATION_SECONDS);
		}
		secondsLeft = computeRemainingSeconds(endsAt);
		if (secondsLeft <= 0) {
			finishTest();
			return;
		}
		stage = 'running';
		assessment.setTestProgress('tiu', {
			status: 'in_progress',
			answeredCount,
			totalCount: TIU_TOTAL_QUESTIONS
		});
		persistAutosave();
	}

	function selectOption(optKey: 'A' | 'B' | 'C' | 'D' | 'E') {
		answers = { ...answers, [activeIndex]: optKey };
		persistAutosave();
		assessment.setTestProgress('tiu', {
			status: 'in_progress',
			answeredCount: Object.keys(answers).length,
			totalCount: TIU_TOTAL_QUESTIONS
		});
	}

	function finishTest() {
		if (stage === 'completed') return;
		stage = 'completed';
		persistAutosave();
		assessment.completeTest(
			'tiu',
			Object.keys(answers).length,
			TIU_TOTAL_QUESTIONS,
			`${Object.keys(answers).length}/${TIU_TOTAL_QUESTIONS} soal terjawab`
		);
	}
</script>

<svelte:head>
	<title>Cognitive | BCS Assessment</title>
</svelte:head>

<div class="min-h-screen flex flex-col">
	{#if stage === 'intro'}
		<TestHeader title="Cognitive" subtitle="Petunjuk & Contoh Soal" exitHref="/" />

		<main class="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-4 md:px-8 py-6 md:py-12 flex items-center">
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
							25 Soal • 7 Menit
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
							'Sebelum mulai, silakan perhatikan contoh soal yang ditampilkan pada layar pertama.',
							'Amati perubahan pada gambar pertama ke kedua, lalu gunakan aturan yang sama untuk menentukan gambar berikutnya.',
							'Jika sudah paham, Anda dapat melanjutkan ke soal-soal utama (nomor 2 hingga 25).',
							'Pilih jawaban yang paling tepat (A–E) untuk setiap soal dan kerjakan secara mandiri.',
							'Kerjakan dengan teliti dan perhatikan waktu yang tersedia (7 menit otomatis tersubmit saat habis).'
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
							onclick={startTest}
							class="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-black shadow-lg shadow-indigo-600/25 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
						>
							<span>Mulai Tes Cognitive</span>
							<span class="material-symbols-outlined text-base">arrow_forward</span>
						</button>
					</div>
				</div>
			</div>
		</main>
	{:else if stage === 'running'}
		<TestHeader
			title="Cognitive"
			subtitle="Analogi & Penalaran Pola Gambar"
			progressBadge="{answeredCount} / {TIU_TOTAL_QUESTIONS} Terjawab"
			showFinish={true}
			onFinish={finishTest}
			{answeredCount}
			totalCount={TIU_TOTAL_QUESTIONS}
			itemUnit="soal"
			exitHref="/"
		/>

		<main class="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 md:px-8 py-4 sm:py-6">
			<div class="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
				<!-- Left Main Question Card -->
				<section aria-label="Area soal Cognitive" class="lg:col-span-8 bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4 sm:space-y-6">
					<!-- Header -->
					<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 pb-3.5 sm:pb-4 border-b border-slate-100 dark:border-slate-800">
						<div>
							<h1 class="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
								{currentQ.isExample ? 'Soal Nomor 1 (Contoh)' : `Soal Nomor ${activeIndex + 1} (PG)`}
							</h1>
							<p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
								{currentQ.prompt}
							</p>
						</div>
						<span class="self-start sm:self-auto shrink-0 px-3 py-1 rounded-xl text-[11px] font-black bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
							{currentQ.category}
						</span>
					</div>

					<!-- Stimulus Row (1) -> (2) = (3) -> (4) -->
					<div class="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-2.5 sm:p-4">
						<div class="grid grid-cols-4 gap-1.5 sm:gap-3 items-center">
							{#each currentQ.stimuli as figSvg, sIdx}
								{@const isTarget = sIdx === currentQ.questionIndex}
								<div class="flex flex-col items-center gap-1 sm:gap-1.5">
									<div class="w-full rounded-xl sm:rounded-2xl border-2 p-1.5 sm:p-2.5 flex items-center justify-center [&_svg]:h-14 sm:[&_svg]:h-24 {isTarget ? 'border-dashed border-amber-500 bg-amber-50/70 dark:bg-amber-950/30' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'}">
										<SafeSvg svg={figSvg} />
									</div>
									<span class="font-mono text-[11px] sm:text-xs font-black text-slate-600 dark:text-slate-300">
										({sIdx + 1})
									</span>
								</div>
							{/each}
						</div>
					</div>

					<!-- Visual Options A-E -->
					<div class="space-y-2.5 sm:space-y-3">
						<div class="flex items-center justify-between text-xs">
							<span class="font-bold text-slate-800 dark:text-slate-200">Pilihan Jawaban</span>
							<span class="text-slate-500 dark:text-slate-400">Pilih salah satu gambar (A–E)</span>
						</div>

						<div class="grid grid-cols-5 gap-1.5 sm:gap-3" role="radiogroup" aria-label="Pilihan gambar Cognitive">
							{#each currentQ.options as opt}
								{@const isSelected = answers[activeIndex] === opt.key}
								<button
									type="button"
									role="radio"
									aria-checked={isSelected}
									onclick={() => selectOption(opt.key)}
									class="flex flex-col items-center gap-1.5 sm:gap-2 rounded-xl sm:rounded-2xl border p-1.5 sm:p-3 [&_svg]:h-12 sm:[&_svg]:h-24 transition-all cursor-pointer {isSelected ? 'border-indigo-500 bg-indigo-50/80 dark:bg-indigo-950/50 ring-2 ring-indigo-500/30 shadow-md' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'}"
								>
									<SafeSvg svg={opt.svg} />
									<span class="px-1.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-[11px] font-black {isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}">
										<span class="hidden sm:inline">Pilihan </span>{opt.key}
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
							onclick={() => (activeIndex = Math.max(0, activeIndex - 1))}
							class="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] sm:text-xs font-bold transition-all cursor-pointer"
						>
							<span class="material-symbols-outlined text-base">arrow_back</span>
							<span>Sebelumnya</span>
						</button>

						{#if activeIndex < TIU_TOTAL_QUESTIONS - 1}
							<button
								type="button"
								onclick={() => (activeIndex += 1)}
								class="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] sm:text-xs font-bold shadow-md transition-all cursor-pointer"
							>
								<span>Berikutnya</span>
								<span class="material-symbols-outlined text-base">arrow_forward</span>
							</button>
						{:else}
							<button
								type="button"
								onclick={finishTest}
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
							{#each TIU_QUESTIONS as _, idx}
								{@const ans = answers[idx]}
								{@const isActive = idx === activeIndex}
								<button
									type="button"
									onclick={() => (activeIndex = idx)}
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
			summaryValue="{Math.max(answeredCount, assessment.getTestProgress('tiu').answeredCount)} / {TIU_TOTAL_QUESTIONS} Soal"
		/>
	{/if}
</div>

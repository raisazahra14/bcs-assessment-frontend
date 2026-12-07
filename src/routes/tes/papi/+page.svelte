<script lang="ts">
	import { onMount } from 'svelte';
	import TestHeader from '$lib/components/TestHeader.svelte';
	import TestCompletionCard from '$lib/components/TestCompletionCard.svelte';
	import { PAPI_DURATION_SECONDS, PAPI_QUESTIONS } from '$lib/data/papi';
	import { assessment } from '$lib/stores/assessment.svelte';

	type Stage = 'intro' | 'running' | 'completed';

	let stage = $state<Stage>('intro');
	let currentIndex = $state(0);
	let selectedAnswers = $state<Record<number, 'A' | 'B'>>({});
	let secondsLeft = $state(PAPI_DURATION_SECONDS);
	let showNavigator = $state(false);

	const currentQ = $derived(PAPI_QUESTIONS[currentIndex]);
	const answeredCount = $derived(Object.keys(selectedAnswers).length);
	const progressPct = $derived(Math.round(((currentIndex + 1) / PAPI_QUESTIONS.length) * 100));

	function formatTime(sec: number): string {
		const m = String(Math.floor(sec / 60)).padStart(2, '0');
		const s = String(sec % 60).padStart(2, '0');
		return `${m}:${s}`;
	}

	onMount(() => {
		try {
			const saved = sessionStorage.getItem('bcs_papi_autosave');
			if (saved) {
				const parsed = JSON.parse(saved);
				if (parsed.selectedAnswers && typeof parsed.selectedAnswers === 'object') {
					selectedAnswers = parsed.selectedAnswers;
				}
				if (typeof parsed.currentIndex === 'number') {
					currentIndex = Math.min(PAPI_QUESTIONS.length - 1, Math.max(0, parsed.currentIndex));
				}
			}
		} catch {
			// Ignore invalid autosave
		}
	});

	$effect(() => {
		if (stage !== 'running') return;
		const id = setInterval(() => {
			if (secondsLeft > 1) {
				secondsLeft -= 1;
			} else {
				secondsLeft = 0;
				finishTest();
			}
		}, 1000);
		return () => clearInterval(id);
	});

	function persistAutosave() {
		try {
			sessionStorage.setItem(
				'bcs_papi_autosave',
				JSON.stringify({ currentIndex, selectedAnswers, updatedAt: Date.now() })
			);
		} catch {
			// Ignore quota errors
		}
	}

	function startTest() {
		stage = 'running';
		assessment.setTestProgress('papi', {
			status: 'in_progress',
			answeredCount,
			totalCount: PAPI_QUESTIONS.length
		});
	}

	function chooseStatement(choice: 'A' | 'B') {
		selectedAnswers = { ...selectedAnswers, [currentQ.num]: choice };
		persistAutosave();
		assessment.setTestProgress('papi', {
			status: 'in_progress',
			answeredCount: Object.keys(selectedAnswers).length,
			totalCount: PAPI_QUESTIONS.length
		});
	}

	function handleNext() {
		if (currentIndex < PAPI_QUESTIONS.length - 1) {
			currentIndex += 1;
		} else {
			finishTest();
		}
	}

	function finishTest() {
		if (stage === 'completed') return;
		stage = 'completed';
		persistAutosave();
		const count = Object.keys(selectedAnswers).length;
		assessment.completeTest(
			'papi',
			count,
			PAPI_QUESTIONS.length,
			`${count}/${PAPI_QUESTIONS.length} pernyataan terjawab`
		);
	}

	function retryTest() {
		selectedAnswers = {};
		currentIndex = 0;
		secondsLeft = PAPI_DURATION_SECONDS;
		try {
			sessionStorage.removeItem('bcs_papi_autosave');
		} catch {
			// Ignore
		}
		stage = 'intro';
	}
</script>

<svelte:head>
	<title>Test Psikologi PAPI Kostick | BCS Assessment</title>
</svelte:head>

<div class="min-h-screen flex flex-col">
	{#if stage === 'intro'}
		<TestHeader title="Test Psikologi PAPI Kostick" subtitle="Petunjuk Pengerjaan (90 Pernyataan)" exitHref="/" />

		<main class="flex-1 max-w-6xl w-full mx-auto px-4 md:px-8 py-8 md:py-12 flex items-center">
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
							90 Pernyataan • 25 Menit
						</span>
						<h1 class="text-2xl md:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
							Test Psikologi PAPI Kostick
						</h1>
						<p class="text-xs md:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
							Tes yang mengukur perilaku dan gaya kerja Anda melalui 20 aspek kepribadian kerja seperti kepemimpinan, ambisi kerja, ketelitian, serta kemampuan bersosialisasi di lingkungan perusahaan.
						</p>
					</div>

					<ul class="space-y-2.5 text-xs md:text-sm text-slate-700 dark:text-slate-300">
						{#each [
							'Jumlah soal: 90 pasang pernyataan (pilih A atau B yang paling sesuai).',
							'Durasi pengerjaan: 25 menit.',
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
						<span>Mulai Tes PAPI Kostick</span>
						<span class="material-symbols-outlined text-base">arrow_forward</span>
					</button>
				</div>
			</div>
		</main>
	{:else if stage === 'running'}
		<TestHeader
			title="Test Psikologi PAPI Kostick"
			subtitle="Pertanyaan {currentQ.num} dari {PAPI_QUESTIONS.length}"
			timerText={formatTime(secondsLeft)}
			progressBadge="{answeredCount} / {PAPI_QUESTIONS.length} Terjawab"
			showFinish={true}
			onFinish={finishTest}
			exitHref="/"
		/>

		<main class="flex-1 max-w-4xl w-full mx-auto px-4 md:px-8 py-6 space-y-5">
			<!-- Top Subheader & Progress Bar -->
			<div class="space-y-2">
				<div class="flex items-center justify-between text-xs font-bold">
					<span class="text-slate-700 dark:text-slate-200 tabular-nums">
						Pertanyaan {currentQ.num} dari {PAPI_QUESTIONS.length}
					</span>
					<button
						type="button"
						onclick={() => (showNavigator = !showNavigator)}
						class="text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
					>
						<span class="material-symbols-outlined text-base">grid_view</span>
						<span>{showNavigator ? 'Tutup Navigator' : 'Navigator 90 Nomor'}</span>
					</button>
				</div>
				<div class="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
					<div
						class="h-full bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full transition-all duration-300"
						style="width: {progressPct}%"
					></div>
				</div>
			</div>

			{#if showNavigator}
				<div class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-3">
					<div class="flex items-center justify-between text-xs">
						<span class="font-black text-slate-900 dark:text-white">Daftar 90 Pertanyaan</span>
						<span class="text-slate-500 dark:text-slate-400">{answeredCount} terjawab</span>
					</div>
					<div class="grid grid-cols-9 sm:grid-cols-15 gap-1.5">
						{#each PAPI_QUESTIONS as q, idx}
							{@const ans = selectedAnswers[q.num]}
							{@const isCur = idx === currentIndex}
							<button
								type="button"
								onclick={() => (currentIndex = idx)}
								class="h-8 rounded-lg border font-mono text-[11px] font-bold tabular-nums cursor-pointer {isCur ? 'bg-amber-500 text-white border-amber-500' : ans ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'}"
							>
								{q.num}
							</button>
						{/each}
					</div>
				</div>
			{/if}

			<!-- Forced-Choice Question Card -->
			<section class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-sm space-y-6">
				<p class="text-sm md:text-base font-bold text-slate-900 dark:text-white">
					Pilih salah satu pernyataan yang paling menggambarkan diri Anda:
				</p>

				<div class="space-y-3.5" role="radiogroup" aria-label="Pilihan pernyataan PAPI Kostick">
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
							class="w-full text-left rounded-2xl border p-4 md:p-5 flex items-center justify-between gap-4 transition-all cursor-pointer {isChosen ? 'border-2 border-indigo-500 bg-indigo-50/80 dark:bg-indigo-950/50 shadow-md' : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 hover:border-indigo-300 dark:hover:border-slate-700'}"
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
				<div class="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
					<button
						type="button"
						disabled={currentIndex === 0}
						onclick={() => (currentIndex = Math.max(0, currentIndex - 1))}
						class="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold cursor-pointer"
					>
						<span class="material-symbols-outlined text-base">arrow_back</span>
						<span>Sebelumnya</span>
					</button>

					<button
						type="button"
						onclick={handleNext}
						class="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-black shadow-md transition-all cursor-pointer"
					>
						<span>{currentIndex === PAPI_QUESTIONS.length - 1 ? 'Selesaikan Tes' : 'Selanjutnya'}</span>
						<span class="material-symbols-outlined text-base">
							{currentIndex === PAPI_QUESTIONS.length - 1 ? 'check_circle' : 'arrow_forward'}
						</span>
					</button>
				</div>
			</section>
		</main>
	{:else}
		<TestHeader title="Test Psikologi PAPI Kostick" exitHref="/" exitLabel="Dashboard" />
		<TestCompletionCard
			testTitle="Test Psikologi PAPI Kostick"
			message="Seluruh jawaban Anda telah tercatat dengan aman di sistem BCS Assessment PT Buana Centra Swakarsa untuk proses scoring profil kerja berikutnya."
			summaryLabel="Total Pernyataan Terjawab"
			summaryValue="{answeredCount} / {PAPI_QUESTIONS.length} Pernyataan"
			onRetry={retryTest}
		/>
	{/if}
</div>

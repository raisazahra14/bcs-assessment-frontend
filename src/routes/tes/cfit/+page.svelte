<script lang="ts">
	import { onMount } from 'svelte';
	import TestHeader from '$lib/components/TestHeader.svelte';
	import TestCompletionCard from '$lib/components/TestCompletionCard.svelte';
	import { CFIT_SUBTESTS, getCfitPuzzle } from '$lib/data/cfit';
	import { assessment } from '$lib/stores/assessment.svelte';

	type Stage = 'intro' | 'running' | 'completed';

	const TOTAL_CFIT_ITEMS = CFIT_SUBTESTS.reduce((sum, s) => sum + s.totalQ, 0); // 50

	let stage = $state<Stage>('intro');
	let activeSubtest = $state(0);
	let activeQ = $state(0);
	let answers = $state<Record<string, string[]>>({});
	let secondsLeft = $state(CFIT_SUBTESTS[0].durationSeconds);

	const currentSub = $derived(CFIT_SUBTESTS[activeSubtest]);
	const currentPuzzle = $derived(getCfitPuzzle(activeSubtest, activeQ));
	const ansKey = $derived(`${activeSubtest}-${activeQ}`);
	const selectedArr = $derived(answers[ansKey] ?? []);

	const subtestAnsweredCount = $derived(
		Array.from({ length: currentSub.totalQ }, (_, i) => `${activeSubtest}-${i}`).filter(
			(k) => (answers[k]?.length ?? 0) > 0
		).length
	);

	const totalAnsweredCount = $derived(
		Object.values(answers).filter((arr) => arr && arr.length > 0).length
	);

	function formatTime(sec: number): string {
		const m = String(Math.floor(sec / 60)).padStart(2, '0');
		const s = String(sec % 60).padStart(2, '0');
		return `${m}:${s}`;
	}

	onMount(() => {
		try {
			const saved = sessionStorage.getItem('bcs_cfit_autosave');
			if (saved) {
				const parsed = JSON.parse(saved);
				if (parsed.answers && typeof parsed.answers === 'object') {
					answers = parsed.answers;
				}
				if (typeof parsed.activeSubtest === 'number') {
					activeSubtest = Math.min(CFIT_SUBTESTS.length - 1, Math.max(0, parsed.activeSubtest));
					secondsLeft = CFIT_SUBTESTS[activeSubtest].durationSeconds;
				}
				if (typeof parsed.activeQ === 'number') {
					activeQ = Math.min(CFIT_SUBTESTS[activeSubtest].totalQ - 1, Math.max(0, parsed.activeQ));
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
			} else if (activeSubtest < CFIT_SUBTESTS.length - 1) {
				switchSubtest(activeSubtest + 1);
			} else {
				finishTest();
			}
		}, 1000);
		return () => clearInterval(id);
	});

	function persistAutosave() {
		try {
			sessionStorage.setItem(
				'bcs_cfit_autosave',
				JSON.stringify({ activeSubtest, activeQ, answers, updatedAt: Date.now() })
			);
		} catch {
			// Ignore quota errors
		}
	}

	function startTest() {
		stage = 'running';
		assessment.setTestProgress('cfit', {
			status: 'in_progress',
			answeredCount: totalAnsweredCount,
			totalCount: TOTAL_CFIT_ITEMS
		});
	}

	function switchSubtest(subIdx: number) {
		activeSubtest = subIdx;
		activeQ = 0;
		secondsLeft = CFIT_SUBTESTS[subIdx].durationSeconds;
		persistAutosave();
	}

	function pickOption(pick: string) {
		const cur = answers[ansKey] ? [...answers[ansKey]] : [];
		let updated: string[];
		if (currentSub.multiPick === 2) {
			const pos = cur.indexOf(pick);
			if (pos !== -1) {
				cur.splice(pos, 1);
			} else {
				if (cur.length >= 2) cur.shift();
				cur.push(pick);
			}
			updated = cur;
		} else {
			updated = [pick];
		}
		answers = { ...answers, [ansKey]: updated };
		persistAutosave();
		assessment.setTestProgress('cfit', {
			status: 'in_progress',
			answeredCount: Object.values(answers).filter((a) => a && a.length > 0).length,
			totalCount: TOTAL_CFIT_ITEMS
		});
	}

	function nextQuestion() {
		if (activeQ < currentSub.totalQ - 1) {
			activeQ += 1;
		} else if (activeSubtest < CFIT_SUBTESTS.length - 1) {
			switchSubtest(activeSubtest + 1);
		} else {
			finishTest();
		}
	}

	function prevQuestion() {
		if (activeQ > 0) {
			activeQ -= 1;
		}
	}

	function finishTest() {
		if (stage === 'completed') return;
		stage = 'completed';
		persistAutosave();
		const totalAns = Object.values(answers).filter((a) => a && a.length > 0).length;
		assessment.completeTest(
			'cfit',
			totalAns,
			TOTAL_CFIT_ITEMS,
			`${totalAns}/${TOTAL_CFIT_ITEMS} soal (4 subtes)`
		);
	}

	function retryTest() {
		answers = {};
		activeSubtest = 0;
		activeQ = 0;
		secondsLeft = CFIT_SUBTESTS[0].durationSeconds;
		try {
			sessionStorage.removeItem('bcs_cfit_autosave');
		} catch {
			// Ignore
		}
		stage = 'intro';
	}
</script>

<svelte:head>
	<title>Tes CFIT Skala 3 | BCS Assessment</title>
</svelte:head>

<div class="min-h-screen flex flex-col">
	{#if stage === 'intro'}
		<TestHeader title="Test CFIT 3" subtitle="Culture Fair Intelligence Test • 4 Subtes" exitHref="/" />

		<main class="flex-1 max-w-6xl w-full mx-auto px-4 md:px-8 py-8 space-y-10">
			<!-- Hero Row -->
			<section class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
				<div class="lg:col-span-5 flex justify-center">
					<div class="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
						<svg viewBox="0 0 380 280" fill="none" class="w-full h-auto text-slate-800 dark:text-slate-100" aria-hidden="true">
							<rect x="16" y="16" width="348" height="248" rx="18" fill="rgba(99,102,241,0.06)" stroke="rgba(99,102,241,0.35)" stroke-width="2" />
							<rect x="16" y="16" width="348" height="36" rx="16" fill="#4f46e5" />
							<circle cx="38" cy="34" r="4.5" fill="#fbbf24" />
							<circle cx="54" cy="34" r="4.5" fill="#c7d2fe" />
							<text x="72" y="38" fill="#ffffff" font-family="sans-serif" font-weight="700" font-size="11">CFIT SKALA 3 • 4 SUBTES</text>

							<!-- Mini series -->
							<rect x="36" y="72" width="64" height="60" rx="10" fill="rgba(148,163,184,0.12)" stroke="currentColor" stroke-opacity="0.25" />
							<path d="M68 120V84M68 92L61 85M68 92L75 85M68 102L76 96" stroke="#6366f1" stroke-width="2.5" stroke-linecap="round" />

							<rect x="114" y="72" width="64" height="60" rx="10" fill="rgba(148,163,184,0.12)" stroke="currentColor" stroke-opacity="0.25" />
							<g transform="translate(146 102) rotate(22)">
								<path d="M0 18V-18M0 -10L-7 -17M0 -10L7 -17M0 0L8 -6" stroke="#6366f1" stroke-width="2.5" stroke-linecap="round" />
							</g>

							<rect x="192" y="72" width="64" height="60" rx="10" fill="rgba(148,163,184,0.12)" stroke="currentColor" stroke-opacity="0.25" />
							<g transform="translate(224 102) rotate(45)">
								<path d="M0 18V-18M0 -10L-7 -17M0 -10L7 -17M0 0L8 -6" stroke="#6366f1" stroke-width="2.5" stroke-linecap="round" />
							</g>

							<rect x="270" y="72" width="64" height="60" rx="10" fill="rgba(245,158,11,0.12)" stroke="#f59e0b" stroke-width="2" stroke-dasharray="5 3" />
							<text x="302" y="111" text-anchor="middle" fill="#f59e0b" font-family="monospace" font-weight="800" font-size="24">?</text>

							<!-- Subtest badges -->
							<rect x="36" y="150" width="144" height="44" rx="10" fill="rgba(99,102,241,0.12)" stroke="#6366f1" stroke-width="1.5" />
							<text x="50" y="169" fill="#6366f1" font-family="sans-serif" font-weight="800" font-size="10">TES 1 & TES 3</text>
							<text x="50" y="184" fill="currentColor" font-family="sans-serif" font-weight="600" font-size="10">Deret & Matriks Pola</text>

							<rect x="192" y="150" width="142" height="44" rx="10" fill="rgba(245,158,11,0.12)" stroke="#f59e0b" stroke-width="1.5" />
							<text x="206" y="169" fill="#d97706" font-family="sans-serif" font-weight="800" font-size="10">TES 2 & TES 4</text>
							<text x="206" y="184" fill="currentColor" font-family="sans-serif" font-weight="600" font-size="10">Klasifikasi & Topologi</text>

							<!-- Strip -->
							<rect x="36" y="210" width="298" height="36" rx="10" fill="rgba(148,163,184,0.12)" />
							<circle cx="62" cy="228" r="10" fill="none" stroke="currentColor" stroke-width="1.8" />
							<rect x="55" y="221" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" />
							<circle cx="62" cy="228" r="3" fill="#f59e0b" />
							<text x="84" y="232" fill="currentColor" font-family="sans-serif" font-weight="700" font-size="11">4 Bagian • Total 12,5 Menit (50 Soal)</text>
						</svg>
					</div>
				</div>

				<div class="lg:col-span-7 space-y-5">
					<div class="space-y-2">
						<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
							4 Subtes • 50 Soal • 12,5 Menit
						</span>
						<h1 class="text-2xl md:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
							Test CFIT 3 (Culture Fair Intelligence Test)
						</h1>
						<p class="text-xs md:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
							Pada tes ini, Anda akan mengerjakan beberapa jenis soal yang berisi gambar dan pola. Tugas Anda adalah mengamati gambar, memahami pola atau hubungan antar gambar, kemudian memilih jawaban yang paling tepat.
						</p>
					</div>

					<ul class="space-y-2.5 text-xs md:text-sm text-slate-700 dark:text-slate-300">
						{#each [
							'Setiap bagian memiliki petunjuk pengerjaan berbeda. Perhatikan contoh soal sebelum memulai tiap bagian.',
							'Bacalah petunjuk dengan teliti dan kerjakan soal sesuai jumlah pilihan jawaban (Test 2 memilih tepat 2 gambar).',
							'Setiap bagian memiliki batas waktu pengerjaan terpisah (otomatis lanjut saat waktu habis).',
							'Kerjakan secara mandiri dan fokus. Jika sudah siap, klik tombol mulai di bawah.'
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
						<span>Mulai Tes CFIT 3</span>
						<span class="material-symbols-outlined text-base">arrow_forward</span>
					</button>
				</div>
			</section>

			<!-- 4 Subtest Guides Grid -->
			<section class="space-y-4">
				<div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
					<h2 class="text-lg font-black text-slate-900 dark:text-white">Petunjuk & Contoh Tiap Bagian</h2>
					<span class="text-xs font-bold text-indigo-600 dark:text-indigo-400">4 Subtes</span>
				</div>

				<div class="grid grid-cols-1 md:grid-cols-2 gap-5">
					{#each CFIT_SUBTESTS as sub}
						<article class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-3">
							<div class="flex items-center justify-between gap-2">
								<h3 class="text-sm font-black text-slate-900 dark:text-white">{sub.guideTitle}</h3>
								<span class="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold shrink-0">
									<span class="material-symbols-outlined text-xs">timer</span>
									<span>{sub.durationLabel}</span>
								</span>
							</div>
							<p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{sub.guideBody}</p>
							<div class="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3">
								{@html getCfitPuzzle(sub.id, 0).stimulusHtml}
							</div>
						</article>
					{/each}
				</div>
			</section>
		</main>
	{:else if stage === 'running'}
		<TestHeader
			title="Tes CFIT 3"
			subtitle={currentSub.sidebarLabel}
			timerText={formatTime(secondsLeft)}
			progressBadge="{subtestAnsweredCount} / {currentSub.totalQ} Terjawab"
			showFinish={true}
			onFinish={finishTest}
			exitHref="/"
		/>

		<main class="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-6">
			<div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
				<!-- Left Main Question Card -->
				<section aria-label="Area soal CFIT 3" class="lg:col-span-8 bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-5">
					<!-- Subtest Tabs -->
					<div class="flex flex-wrap items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-4" role="tablist">
						{#each CFIT_SUBTESTS as sub}
							{@const isCur = sub.id === activeSubtest}
							<button
								type="button"
								role="tab"
								aria-selected={isCur}
								onclick={() => switchSubtest(sub.id)}
								class="px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer {isCur ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}"
							>
								{sub.name} ({sub.durationLabel})
							</button>
						{/each}
					</div>

					<!-- Subtest Guide Strip -->
					<div class="rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/50 px-4 py-3 flex items-start gap-2.5">
						<span class="material-symbols-outlined text-indigo-600 dark:text-indigo-400 text-lg mt-0.5 shrink-0 fill">info</span>
						<div>
							<p class="text-xs font-black text-slate-900 dark:text-white">{currentSub.guideTitle}</p>
							<p class="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{currentSub.guideBody}</p>
						</div>
					</div>

					<!-- Question Title -->
					<div class="flex items-center justify-between gap-3">
						<h1 class="text-lg font-black text-slate-900 dark:text-white">
							Soal Nomor {activeQ + 1} ({currentSub.name})
						</h1>
						<span class="px-3 py-1 rounded-xl text-[11px] font-black bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
							{currentSub.badge}
						</span>
					</div>

					<!-- Crisp SVG Puzzle -->
					<div class="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-4 flex items-center justify-center">
						{@html currentPuzzle.stimulusHtml}
					</div>

					<!-- Option Buttons -->
					<div class="space-y-2.5">
						<div class="flex items-center justify-between text-xs">
							<span class="font-bold text-slate-800 dark:text-slate-200">Pilih Jawaban</span>
							<span class="font-semibold text-indigo-600 dark:text-indigo-400">
								{currentSub.multiPick === 2 ? 'Pilih tepat 2 jawaban' : 'Pilih 1 jawaban'}
							</span>
						</div>

						<div class="grid {currentSub.optionKeys.length === 6 ? 'grid-cols-3 sm:grid-cols-6' : 'grid-cols-2 sm:grid-cols-5'} gap-2.5">
							{#each currentSub.optionKeys as optKey}
								{@const isSel = selectedArr.includes(optKey)}
								<button
									type="button"
									onclick={() => pickOption(optKey)}
									class="h-12 rounded-2xl border font-mono text-sm font-black transition-all cursor-pointer {isSel ? 'bg-indigo-600 text-white border-indigo-600 shadow-md ring-2 ring-indigo-500/30' : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-400'}"
								>
									{optKey}
								</button>
							{/each}
						</div>
					</div>

					<!-- Bottom Prev / Next -->
					<div class="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
						<button
							type="button"
							disabled={activeQ === 0}
							onclick={prevQuestion}
							class="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold transition-all cursor-pointer"
						>
							<span class="material-symbols-outlined text-base">arrow_back</span>
							<span>Sebelumnya</span>
						</button>

						<button
							type="button"
							onclick={nextQuestion}
							class="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md transition-all cursor-pointer"
						>
							<span>
								{activeQ === currentSub.totalQ - 1 && activeSubtest === CFIT_SUBTESTS.length - 1
									? 'Selesaikan CFIT 3'
									: activeQ === currentSub.totalQ - 1
										? 'Lanjut Subtes Berikutnya'
										: 'Berikutnya'}
							</span>
							<span class="material-symbols-outlined text-base">arrow_forward</span>
						</button>
					</div>
				</section>

				<!-- Right Sidebar -->
				<aside class="lg:col-span-4 space-y-5">
					<div class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-2.5">
						<span class="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Tipe Soal</span>
						<div class="px-4 py-2.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 text-center">
							<span class="text-sm font-black text-indigo-700 dark:text-indigo-300">{currentSub.sidebarLabel}</span>
						</div>
					</div>

					<div class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-4">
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

						<div class="grid grid-cols-5 gap-2">
							{#each Array.from({ length: currentSub.totalQ }) as _, idx}
								{@const arr = answers[`${activeSubtest}-${idx}`] ?? []}
								{@const isAct = idx === activeQ}
								<button
									type="button"
									onclick={() => (activeQ = idx)}
									class="h-10 rounded-xl border font-mono text-xs font-bold tabular-nums flex items-center justify-center transition-all cursor-pointer {isAct ? 'bg-amber-500 text-white border-amber-500 ring-2 ring-amber-500/30 shadow-sm' : arr.length > 0 ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'}"
								>
									{idx + 1}{#if arr.length > 0}<sup class="ml-0.5 text-[10px] font-black">{arr.join('')}</sup>{/if}
								</button>
							{/each}
						</div>
					</div>
				</aside>
			</div>
		</main>
	{:else}
		<TestHeader title="Tes CFIT 3" exitHref="/" exitLabel="Dashboard" />
		<TestCompletionCard
			testTitle="Tes CFIT 3"
			message="Seluruh jawaban Anda dari Test 1 hingga Test 4 telah berhasil dikirim dan tersimpan dengan aman di sistem BCS Assessment PT Buana Centra Swakarsa."
			summaryLabel="Total Soal Terjawab (4 Subtes)"
			summaryValue="{totalAnsweredCount} / {TOTAL_CFIT_ITEMS} Soal"
			onRetry={retryTest}
		/>
	{/if}
</div>

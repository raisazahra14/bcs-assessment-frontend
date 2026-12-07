<script lang="ts">
	import { onMount } from 'svelte';
	import TestHeader from '$lib/components/TestHeader.svelte';
	import TestCompletionCard from '$lib/components/TestCompletionCard.svelte';
	import {
		COLS_PER_SESSION,
		KRAEPELIN_COLUMNS,
		ROWS_PER_COL,
		SESSION_DURATION_SEC,
		TOTAL_SESSIONS
	} from '$lib/data/kraepelin';
	import { assessment } from '$lib/stores/assessment.svelte';

	type Stage = 'intro' | 'running' | 'completed';

	let stage = $state<Stage>('intro');
	let showNumpad = $state(true);

	// Answer map: key = `${globalColIdx}-${rowIdx}`
	let answers = $state<Record<string, string>>({});

	// Session state (3 cols / session)
	let currentSession = $state(0);
	let activeColOffset = $state(0);
	let sessionSecondsLeft = $state(SESSION_DURATION_SEC);

	// Active row index (bottom-to-top: 26 down to 0)
	let activeRow = $state(ROWS_PER_COL - 2);

	const startCol = $derived(currentSession * COLS_PER_SESSION);
	const endCol = $derived(Math.min(startCol + COLS_PER_SESSION, KRAEPELIN_COLUMNS.length));
	const sessionCols = $derived(KRAEPELIN_COLUMNS.slice(startCol, endCol));

	const totalAnswered = $derived(Object.keys(answers).length);
	const correctAnswered = $derived(
		Object.entries(answers).filter(([key, val]) => {
			const [cStr, rStr] = key.split('-');
			const c = Number(cStr);
			const r = Number(rStr);
			const col = KRAEPELIN_COLUMNS[c];
			if (!col || r + 1 >= col.length) return false;
			return String((col[r] + col[r + 1]) % 10) === val;
		}).length
	);
	const accuracyPct = $derived(
		totalAnswered > 0 ? Math.round((correctAnswered / totalAnswered) * 100) : 0
	);

	onMount(() => {
		try {
			const saved = sessionStorage.getItem('bcs_kraepelin_autosave');
			if (saved) {
				const parsed = JSON.parse(saved);
				if (parsed.answers && typeof parsed.answers === 'object') {
					answers = parsed.answers;
				}
			}
		} catch {
			// Ignore invalid autosave
		}
	});

	// Timer effect during running stage
	$effect(() => {
		if (stage !== 'running') return;
		const id = setInterval(() => {
			if (sessionSecondsLeft > 1) {
				sessionSecondsLeft -= 1;
			} else {
				nextSession();
			}
		}, 1000);
		return () => clearInterval(id);
	});

	// Keyboard input listener during running stage
	$effect(() => {
		if (stage !== 'running') return;
		function onKeyDown(e: KeyboardEvent) {
			if (/^[0-9]$/.test(e.key)) {
				e.preventDefault();
				submitDigit(e.key);
			} else if (e.key === 'Backspace') {
				e.preventDefault();
				handleBackspace();
			}
		}
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	});

	function persistAutosave() {
		try {
			sessionStorage.setItem(
				'bcs_kraepelin_autosave',
				JSON.stringify({ currentSession, activeColOffset, activeRow, answers, updatedAt: Date.now() })
			);
		} catch {
			// Ignore quota errors
		}
	}

	function startTest() {
		activeRow = ROWS_PER_COL - 2;
		sessionSecondsLeft = SESSION_DURATION_SEC;
		stage = 'running';
		assessment.setTestProgress('kraepelin', {
			status: 'in_progress',
			answeredCount: Math.min(50, Math.max(0, Math.ceil(totalAnswered / 27))),
			totalCount: 50
		});
	}

	function nextSession() {
		if (currentSession < TOTAL_SESSIONS - 1) {
			currentSession += 1;
			activeColOffset = 0;
			activeRow = ROWS_PER_COL - 2;
			sessionSecondsLeft = SESSION_DURATION_SEC;
			persistAutosave();
		} else {
			finishTest();
		}
	}

	function submitDigit(digit: string) {
		if (stage !== 'running') return;
		const globalColIdx = startCol + activeColOffset;
		const sessionLen = Math.min(COLS_PER_SESSION, KRAEPELIN_COLUMNS.length - startCol);
		answers = { ...answers, [`${globalColIdx}-${activeRow}`]: digit };
		if (activeRow > 0) {
			activeRow -= 1;
		} else if (activeColOffset < sessionLen - 1) {
			activeColOffset += 1;
			activeRow = ROWS_PER_COL - 2;
		} else {
			nextSession();
			return;
		}
		persistAutosave();
		const activeColsDone = currentSession * COLS_PER_SESSION + activeColOffset + 1;
		assessment.setTestProgress('kraepelin', {
			status: 'in_progress',
			answeredCount: Math.min(50, activeColsDone),
			totalCount: 50
		});
	}

	function handleBackspace() {
		if (stage !== 'running') return;
		if (activeRow < ROWS_PER_COL - 2) {
			activeRow += 1;
		} else if (activeColOffset > 0) {
			activeColOffset -= 1;
			activeRow = 0;
		}
		const globalColIdx = startCol + activeColOffset;
		const copy = { ...answers };
		delete copy[`${globalColIdx}-${activeRow}`];
		answers = copy;
		persistAutosave();
	}

	function handleNextCol() {
		const sessionLen = Math.min(COLS_PER_SESSION, KRAEPELIN_COLUMNS.length - startCol);
		if (activeColOffset < sessionLen - 1) {
			activeColOffset += 1;
			activeRow = ROWS_PER_COL - 2;
		} else {
			nextSession();
		}
	}

	function toggleFullscreen() {
		if (typeof document === 'undefined') return;
		if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
			document.documentElement.requestFullscreen().catch(() => {});
		} else if (document.fullscreenElement && document.exitFullscreen) {
			document.exitFullscreen().catch(() => {});
		}
	}

	function finishTest() {
		if (stage === 'completed') return;
		stage = 'completed';
		persistAutosave();
		const touchedCols = new Set(Object.keys(answers).map((k) => k.split('-')[0])).size;
		assessment.completeTest(
			'kraepelin',
			Math.max(1, touchedCols),
			50,
			`${totalAnswered} penjumlahan (${accuracyPct}% akurat)`
		);
	}

	function retryTest() {
		answers = {};
		currentSession = 0;
		activeColOffset = 0;
		activeRow = ROWS_PER_COL - 2;
		sessionSecondsLeft = SESSION_DURATION_SEC;
		try {
			sessionStorage.removeItem('bcs_kraepelin_autosave');
		} catch {
			// Ignore
		}
		stage = 'intro';
	}
</script>

<svelte:head>
	<title>Performance | BCS Assessment</title>
</svelte:head>

<div class="min-h-screen flex flex-col">
	{#if stage === 'intro'}
		<TestHeader title="Performance" subtitle="Tes Kecepatan, Ketelitian & Ketahanan" exitHref="/" />

		<main class="flex-1 max-w-5xl w-full mx-auto px-4 md:px-8 py-8 space-y-8">
			<!-- Header -->
			<div class="text-center max-w-2xl mx-auto space-y-2">
				<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
					50 Kolom • 12,5 Menit
				</span>
				<h1 class="text-2xl md:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
					Performance
				</h1>
				<p class="text-xs md:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
					Tes ini terdiri dari beberapa lajur angka. Tugas Anda adalah menjumlahkan dua angka yang berdekatan dari bawah ke atas, lalu menuliskan angka satuannya (digit terakhir).
				</p>
			</div>

			<!-- Unified Card -->
			<section class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-xl space-y-6">
				<!-- Illustration -->
				<div class="flex justify-center">
					<svg viewBox="0 0 380 240" fill="none" class="w-full max-w-sm h-auto text-slate-800 dark:text-slate-100" aria-hidden="true">
						<rect x="75" y="18" width="230" height="204" rx="18" fill="rgba(99,102,241,0.06)" stroke="#4f46e5" stroke-width="2" />
						<rect x="75" y="18" width="230" height="32" rx="16" fill="#4f46e5" />
						<circle cx="96" cy="34" r="4.5" fill="#fbbf24" />
						<circle cx="112" cy="34" r="4.5" fill="#c7d2fe" />
						<text x="130" y="38" fill="#ffffff" font-family="sans-serif" font-weight="700" font-size="11">CONTOH LAJUR ANGKA</text>

						<!-- Col 1 -->
						<text x="115" y="84" fill="currentColor" font-family="monospace" font-weight="700" font-size="18">4</text>
						<text x="115" y="118" fill="currentColor" font-family="monospace" font-weight="700" font-size="18">8</text>
						<text x="115" y="152" fill="currentColor" font-family="monospace" font-weight="700" font-size="18">3</text>
						<text x="115" y="186" fill="currentColor" font-family="monospace" font-weight="700" font-size="18">7</text>
						<rect x="140" y="87" width="24" height="20" rx="5" fill="rgba(99,102,241,0.18)" />
						<text x="148" y="102" fill="#6366f1" font-family="monospace" font-weight="800" font-size="13">2</text>
						<rect x="140" y="121" width="24" height="20" rx="5" fill="rgba(99,102,241,0.18)" />
						<text x="148" y="136" fill="#6366f1" font-family="monospace" font-weight="800" font-size="13">1</text>
						<rect x="140" y="155" width="24" height="20" rx="5" fill="rgba(99,102,241,0.18)" />
						<text x="148" y="170" fill="#6366f1" font-family="monospace" font-weight="800" font-size="13">0</text>

						<!-- Col 2 active -->
						<rect x="190" y="64" width="94" height="140" rx="12" fill="rgba(245,158,11,0.12)" stroke="#f59e0b" stroke-width="1.5" />
						<text x="208" y="88" fill="currentColor" font-family="monospace" font-weight="700" font-size="18">5</text>
						<text x="208" y="122" fill="currentColor" font-family="monospace" font-weight="700" font-size="18">9</text>
						<text x="208" y="156" fill="currentColor" font-family="monospace" font-weight="700" font-size="18">2</text>
						<text x="208" y="190" fill="currentColor" font-family="monospace" font-weight="700" font-size="18">6</text>

						<rect x="236" y="92" width="28" height="22" rx="6" fill="#f59e0b" />
						<text x="245" y="108" fill="#ffffff" font-family="monospace" font-weight="800" font-size="14">4</text>
						<rect x="236" y="126" width="28" height="22" rx="6" fill="rgba(99,102,241,0.18)" stroke="#6366f1" stroke-width="1.5" />
						<text x="245" y="142" fill="#6366f1" font-family="monospace" font-weight="800" font-size="14">1</text>
						<rect x="236" y="160" width="28" height="22" rx="6" fill="rgba(99,102,241,0.18)" stroke="#6366f1" stroke-width="1.5" />
						<text x="245" y="176" fill="#6366f1" font-family="monospace" font-weight="800" font-size="14">8</text>
					</svg>
				</div>

				<!-- 2-Column Checklist -->
				<ul class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
					<li class="flex items-start gap-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-4">
						<span class="material-symbols-outlined text-indigo-600 dark:text-indigo-400 text-lg mt-0.5 shrink-0 fill">check_circle</span>
						<div>
							<p class="font-black text-slate-900 dark:text-white">Contoh Penjumlahan (Ambil Angka Satuan):</p>
							<p class="font-mono mt-1">7 + 8 = 15 → tuliskan <strong class="text-indigo-600 dark:text-indigo-400">5</strong></p>
							<p class="font-mono">3 + 4 = 7 → tuliskan <strong class="text-indigo-600 dark:text-indigo-400">7</strong></p>
						</div>
					</li>
					<li class="flex items-start gap-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-4">
						<span class="material-symbols-outlined text-indigo-600 dark:text-indigo-400 text-lg mt-0.5 shrink-0 fill">check_circle</span>
						<span>Setiap lajur memiliki batas waktu pengerjaan. Apabila waktu habis, sistem otomatis berpindah ke lajur/sesi berikutnya.</span>
					</li>
					<li class="flex items-start gap-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-4">
						<span class="material-symbols-outlined text-indigo-600 dark:text-indigo-400 text-lg mt-0.5 shrink-0 fill">check_circle</span>
						<span>Kerjakan dari <strong>bawah ke atas</strong> dengan cepat dan teliti menggunakan keyboard angka atau tombol Numpad layar.</span>
					</li>
					<li class="flex items-start gap-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-4">
						<span class="material-symbols-outlined text-indigo-600 dark:text-indigo-400 text-lg mt-0.5 shrink-0 fill">check_circle</span>
						<span>Tes ini mengukur kecepatan, ketelitian, konsistensi, serta ketahanan kerja Anda di bawah batas waktu.</span>
					</li>
				</ul>

				<div class="flex justify-center pt-1">
					<button
						type="button"
						onclick={startTest}
						class="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-black shadow-lg shadow-indigo-600/25 transition-all inline-flex items-center gap-2 cursor-pointer active:scale-95"
					>
						<span>Mulai Tes Performance</span>
						<span class="material-symbols-outlined text-base">arrow_forward</span>
					</button>
				</div>
			</section>
		</main>
	{:else if stage === 'running'}
		<TestHeader
			title="Performance (3 Kolom / Sesi)"
			subtitle="Kerjakan dari Bawah ke Atas"
			progressBadge="Sesi {currentSession + 1} / {TOTAL_SESSIONS}"
			progressIcon="view_column"
			showFinish={true}
			onFinish={finishTest}
			exitHref="/"
		>
			{#snippet extraActions()}
				<button
					type="button"
					onclick={() => (showNumpad = !showNumpad)}
					class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
				>
					<span class="material-symbols-outlined text-base">dialpad</span>
					<span>Numpad</span>
				</button>
				<button
					type="button"
					onclick={toggleFullscreen}
					class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
				>
					<span class="material-symbols-outlined text-base">fullscreen</span>
					<span>Fullscreen</span>
				</button>
			{/snippet}
		</TestHeader>

		<main class="flex-1 max-w-4xl w-full mx-auto px-4 md:px-8 py-5 space-y-5">
			<!-- Session Progress Strip -->
				<section class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl px-5 py-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
					<div class="space-y-2">
						<p class="text-sm font-black text-slate-900 dark:text-white">
							Sesi {currentSession + 1} — Kolom {startCol + 1} s.d. {endCol}
						</p>
						<div class="flex flex-wrap items-center gap-1.5">
							{#each Array.from({ length: TOTAL_SESSIONS }) as _, idx}
								<span class="h-1.5 w-4 rounded-full transition-colors {idx < currentSession ? 'bg-amber-500' : idx === currentSession ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-700'}"></span>
							{/each}
						</div>
					</div>

					<button
						type="button"
						onclick={nextSession}
						class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer self-start sm:self-auto"
					>
						<span>Sesi Berikutnya</span>
						<span class="material-symbols-outlined text-base">skip_next</span>
					</button>
				</section>

				<!-- 3-Column Sheet -->
				<section aria-label="Lembar soal Performance 3 kolom" class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 md:p-6 shadow-sm">
					<div class="grid grid-cols-3 gap-3 md:gap-5">
						{#each sessionCols as col, offset}
							{@const globalColIdx = startCol + offset}
							{@const isCurrentCol = offset === activeColOffset}
							<div class="rounded-2xl border p-2.5 md:p-3.5 transition-all {isCurrentCol ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/30 shadow-md' : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40'}">
								<div class="flex items-center justify-between pb-2 mb-2 border-b border-slate-200 dark:border-slate-800">
									<span class="font-mono text-[11px] font-black text-slate-700 dark:text-slate-300">
										Kolom {globalColIdx + 1}
									</span>
									{#if isCurrentCol}
										<span class="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-black">Aktif</span>
									{/if}
								</div>

								<div class="flex flex-col gap-0.5">
									{#each col as digit, rIdx}
										{@const isTarget = isCurrentCol && (rIdx === activeRow || rIdx === activeRow + 1)}
										{@const ansVal = answers[`${globalColIdx}-${rIdx}`]}
										<div class="h-5 px-2 flex items-center justify-center font-mono text-xs tabular-nums rounded-md {isTarget ? 'bg-indigo-600 text-white font-black' : 'text-slate-800 dark:text-slate-200'}">
											<span>{digit}</span>
											{#if ansVal !== undefined}
												<span class="ml-2 px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 font-black text-[11px]">
													{ansVal}
												</span>
											{/if}
										</div>
									{/each}
								</div>
							</div>
						{/each}
					</div>
				</section>

			<!-- Tactile Number Keypad -->
			{#if showNumpad}
				<section aria-label="Number keypad" class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 md:p-5 shadow-sm flex flex-wrap items-center justify-center gap-2.5">
					<div class="grid grid-cols-5 sm:grid-cols-10 gap-2">
						{#each ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] as d}
							<button
								type="button"
								onclick={() => submitDigit(d)}
								class="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 font-mono text-base font-black text-slate-900 dark:text-white transition-all cursor-pointer active:scale-95"
							>
								{d}
							</button>
						{/each}
					</div>

					<button
						type="button"
						onclick={handleBackspace}
						class="h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:border-rose-400 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
					>
						<span class="material-symbols-outlined text-base">backspace</span>
						<span>Hapus</span>
					</button>

					<button
						type="button"
						onclick={handleNextCol}
						class="h-11 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
					>
						<span>Kolom Berikutnya</span>
						<span class="material-symbols-outlined text-base">arrow_forward</span>
					</button>
				</section>
			{/if}
		</main>
	{:else}
		<TestHeader title="Performance" exitHref="/" exitLabel="Dashboard" />
		<TestCompletionCard
			testTitle="Tes Performance"
			message="Seluruh jawaban Anda telah berhasil dikirim dan tersimpan dengan aman di sistem BCS Assessment PT Buana Centra Swakarsa untuk proses scoring kecepatan dan ketelitian."
			summaryLabel="Total Penjumlahan Diisi"
			summaryValue="{totalAnswered} Item (Akurasi {accuracyPct}%)"
			onRetry={retryTest}
		/>
	{/if}
</div>

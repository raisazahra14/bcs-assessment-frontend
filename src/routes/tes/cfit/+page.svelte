<script lang="ts">
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import TestHeader from '$lib/components/TestHeader.svelte';
	import TestCompletionCard from '$lib/components/TestCompletionCard.svelte';
	import CfitExampleCard from '$lib/components/CfitExampleCard.svelte';
	import CfitPracticeCard from '$lib/components/CfitPracticeCard.svelte';
	import CfitStimulusView from '$lib/components/CfitStimulusView.svelte';
	import { getCfitPracticeItems } from '$lib/data/cfit';
	import { assessmentApi } from '$lib/services/assessmentApi';
	import { assessment } from '$lib/stores/assessment.svelte';
	import type { CfitPackageDto } from '$lib/types/assessment';
	import {
		attachBeforeUnloadGuard,
		attachDialogFocusTrap,
		computeRemainingSeconds,
		hasOpenDialog,
		readExamAutosave,
		resolveAuthoritativeDeadline,
		startWallClockTicker,
		writeExamAutosave
	} from '$lib/utils/exam';

	type Stage = 'intro' | 'practice' | 'running' | 'completed';

	let pkg = $state<CfitPackageDto | null>(null);
	let loading = $state(true);
	let loadError = $state<string | null>(null);

	let stage = $state<Stage>('intro');
	let activeSubtest = $state(0);
	let activeQ = $state(0);
	let answers = $state<Record<string, string[]>>({});
	let practiceAnswers = $state<Record<string, string[]>>({});
	let lockedSubtests = $state<boolean[]>([]);
	let subtestEndsAt = $state<(number | null)[]>([]);
	let confirmFinishOpen = $state(false);
	let showNextSubtestModal = $state(false);
	let nextSubtestDialogEl = $state<HTMLElement | null>(null);
	let isSubmittingResult = $state(false);
	let submitError = $state('');
	let pendingCompletedAt = $state<string | null>(null);
	let isStartingSubtest = $state(false);
	let startError = $state('');

	const subtests = $derived(pkg?.subtests ?? []);
	const totalCfitItems = $derived(subtests.reduce((sum, s) => sum + s.totalQ, 0));
	const currentSub = $derived(subtests[activeSubtest]);
	const currentPractices = $derived(
		pkg?.practices?.[activeSubtest] ?? getCfitPracticeItems(activeSubtest)
	);
	const practiceAnsweredCount = $derived.by(() => {
		if (!currentSub) return 0;
		return currentPractices.filter(
			(p) => (practiceAnswers[p.id]?.length ?? 0) >= currentSub.multiPick
		).length;
	});
	const currentItem = $derived(pkg?.items[`${activeSubtest}-${activeQ}`]);
	const ansKey = $derived(`${activeSubtest}-${activeQ}`);
	const selectedArr = $derived(answers[ansKey] ?? []);

	const subtestAnsweredCount = $derived.by(() => {
		if (!currentSub) return 0;
		return Array.from({ length: currentSub.totalQ }, (_, i) => `${activeSubtest}-${i}`).filter(
			(k) => (answers[k]?.length ?? 0) > 0
		).length;
	});

	const totalAnsweredCount = $derived.by(() => {
		let total = 0;
		for (const sub of subtests) {
			for (let q = 0; q < sub.totalQ; q++) {
				if ((answers[`${sub.id}-${q}`]?.length ?? 0) > 0) {
					total += 1;
				}
			}
		}
		return total;
	});

	const firstIncompleteQ = $derived.by(() => {
		if (!currentSub) return null;
		for (let i = 0; i < currentSub.totalQ; i++) {
			if ((answers[`${activeSubtest}-${i}`]?.length ?? 0) === 0) {
				return i;
			}
		}
		return null;
	});
	const isSubtestComplete = $derived(firstIncompleteQ === null);

	async function loadCfit() {
		loading = true;
		loadError = null;
		try {
			const loaded = await assessmentApi.getCfitPackage();
			pkg = loaded;
			assessment.syncServerClock(loaded.serverNow);
			lockedSubtests = Array.from({ length: loaded.subtests.length }, () => false);
			subtestEndsAt = Array.from({ length: loaded.subtests.length }, (_, i) => {
				const serverExp = loaded.subtestExpiresAt?.[i];
				return serverExp
					? resolveAuthoritativeDeadline({
							expiresAt: serverExp,
							durationSeconds: loaded.subtests[i].durationSeconds,
							clockOffsetMs: assessment.serverClockOffsetMs
						})
					: null;
			});

			const parsed = readExamAutosave<{
				stage: Stage;
				activeSubtest: number;
				activeQ: number;
				answers: Record<string, string[]>;
				lockedSubtests: boolean[];
				subtestEndsAt: (number | null)[];
			}>(assessment.getAutosaveKey('cfit'));

			if (parsed) {
				if (parsed.answers && typeof parsed.answers === 'object') {
					answers = parsed.answers;
				}
				if (
					Array.isArray(parsed.lockedSubtests) &&
					parsed.lockedSubtests.length === loaded.subtests.length &&
					parsed.lockedSubtests.every((b: unknown) => typeof b === 'boolean')
				) {
					lockedSubtests = parsed.lockedSubtests;
				}
				if (
					Array.isArray(parsed.subtestEndsAt) &&
					parsed.subtestEndsAt.length === loaded.subtests.length &&
					parsed.subtestEndsAt.every(
						(n: unknown) => n === null || (typeof n === 'number' && Number.isFinite(n))
					)
				) {
					subtestEndsAt = parsed.subtestEndsAt.map((savedTs, i) => {
						const serverExp = loaded.subtestExpiresAt?.[i];
						if (serverExp) {
							return resolveAuthoritativeDeadline({
								expiresAt: serverExp,
								durationSeconds: loaded.subtests[i].durationSeconds,
								clockOffsetMs: assessment.serverClockOffsetMs
							});
						}
						return savedTs;
					});
				}
				if (typeof parsed.activeSubtest === 'number' && loaded.subtests.length > 0) {
					activeSubtest = Math.min(loaded.subtests.length - 1, Math.max(0, parsed.activeSubtest));
					for (let i = 0; i < activeSubtest; i++) {
						lockedSubtests[i] = true;
					}
				}
				if (typeof parsed.activeQ === 'number' && loaded.subtests[activeSubtest]) {
					activeQ = Math.min(loaded.subtests[activeSubtest].totalQ - 1, Math.max(0, parsed.activeQ));
				}
				if (assessment.isTestCompleted('cfit')) {
					stage = 'completed';
					return;
				}
				if (parsed.stage === 'completed') {
					stage = 'completed';
					void submitCompletedResult();
					return;
				}
				if (parsed.stage === 'practice') {
					const now = assessment.getAuthoritativeNow();
					while (
						activeSubtest < loaded.subtests.length &&
						subtestEndsAt[activeSubtest] !== null &&
						subtestEndsAt[activeSubtest]! <= now
					) {
						lockedSubtests[activeSubtest] = true;
						if (activeSubtest < loaded.subtests.length - 1) {
							activeSubtest += 1;
							activeQ = 0;
						} else {
							finishTest();
							return;
						}
					}
					stage = 'practice';
					persistAutosave();
					return;
				}
				if (parsed.stage === 'running') {
					if (!loaded.subtestExpiresAt?.[activeSubtest]) {
						const started = await assessmentApi.startTest('cfit', { subtestId: activeSubtest });
						assessment.syncServerClock(started.serverNow);
						pkg = {
							...loaded,
							serverNow: started.serverNow,
							expiresAt: started.expiresAt,
							subtestExpiresAt: started.subtestExpiresAt ?? loaded.subtestExpiresAt
						};
						const serverExp = pkg.subtestExpiresAt?.[activeSubtest];
						if (serverExp) {
							subtestEndsAt[activeSubtest] = resolveAuthoritativeDeadline({
								expiresAt: serverExp,
								durationSeconds: loaded.subtests[activeSubtest].durationSeconds,
								clockOffsetMs: assessment.serverClockOffsetMs
							});
						}
					}
					const now = assessment.getAuthoritativeNow();
					let advancedByTimeout = false;
					while (
						activeSubtest < loaded.subtests.length &&
						subtestEndsAt[activeSubtest] !== null &&
						subtestEndsAt[activeSubtest]! <= now
					) {
						lockedSubtests[activeSubtest] = true;
						if (activeSubtest < loaded.subtests.length - 1) {
							activeSubtest += 1;
							activeQ = 0;
							advancedByTimeout = true;
						} else {
							finishTest();
							return;
						}
					}
					if (advancedByTimeout) {
						stage = 'practice';
						persistAutosave();
						return;
					}
					syncSubtestClock(activeSubtest);
					stage = 'running';
					persistAutosave();
					return;
				}
				if (subtestEndsAt[activeSubtest] !== null) {
					syncSubtestClock(activeSubtest);
				}
			}
			if (assessment.isTestCompleted('cfit')) {
				stage = 'completed';
			}
		} catch (err) {
			loadError = err instanceof Error ? err.message : 'Gagal memuat paket soal Cognitive.';
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void loadCfit();
	});

	$effect(() => {
		if (stage !== 'running') return;
		const subIdx = activeSubtest;
		const deadline = subtestEndsAt[subIdx];
		return startWallClockTicker(
			() => deadline,
			() => {},
			handleSubtestTimeout,
			500,
			() => assessment.getAuthoritativeNow()
		);
	});

	$effect(() => {
		const shouldProtect =
			stage === 'running' ||
			(stage === 'practice' && activeSubtest > 0) ||
			isSubmittingResult ||
			Boolean(submitError);
		if (!shouldProtect) return;
		return attachBeforeUnloadGuard(
			() =>
				stage === 'running' ||
				(stage === 'practice' && activeSubtest > 0) ||
				isSubmittingResult ||
				Boolean(submitError)
		);
	});

	$effect(() => {
		if (!showNextSubtestModal || !nextSubtestDialogEl) return;
		return attachDialogFocusTrap(nextSubtestDialogEl, () => (showNextSubtestModal = false));
	});

	$effect(() => {
		if (stage !== 'running') return;
		function onKeyDown(e: KeyboardEvent) {
			if (hasOpenDialog() || !currentSub) return;
			const upper = e.key.toUpperCase();
			if (currentSub.optionKeys.includes(upper)) {
				e.preventDefault();
				pickOption(upper);
			} else if (e.key === 'ArrowLeft') {
				e.preventDefault();
				prevQuestion();
			} else if (e.key === 'ArrowRight' && activeQ < currentSub.totalQ - 1) {
				e.preventDefault();
				nextQuestion();
			}
		}
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	});

	function syncSubtestClock(subIdx: number): number {
		const sub = subtests[subIdx];
		if (!sub) return 0;
		subtestEndsAt[subIdx] = resolveAuthoritativeDeadline({
			expiresAt: pkg?.subtestExpiresAt?.[subIdx],
			durationSeconds: sub.durationSeconds,
			clockOffsetMs: assessment.serverClockOffsetMs,
			existingDeadline: subtestEndsAt[subIdx]
		});
		return computeRemainingSeconds(subtestEndsAt[subIdx]!, assessment.getAuthoritativeNow());
	}

	function persistAutosave() {
		writeExamAutosave(assessment.getAutosaveKey('cfit'), {
			stage,
			activeSubtest,
			activeQ,
			answers,
			lockedSubtests: [...lockedSubtests],
			subtestEndsAt: [...subtestEndsAt],
			updatedAt: Date.now()
		});
	}

	function scrollToTop() {
		if (typeof window !== 'undefined') {
			window.scrollTo({ top: 0, behavior: 'smooth' });
		}
	}

	function enterPracticeForActiveSubtest() {
		startError = '';
		if (assessment.isTestCompleted('cfit')) {
			stage = 'completed';
			return;
		}
		while (activeSubtest < subtests.length && lockedSubtests[activeSubtest]) {
			if (activeSubtest < subtests.length - 1) {
				activeSubtest += 1;
				activeQ = 0;
			} else {
				finishTest();
				return;
			}
		}
		activeQ = 0;
		stage = 'practice';
		persistAutosave();
		scrollToTop();
	}

	async function startActiveSubtest() {
		if (isStartingSubtest) return;
		if (assessment.isTestCompleted('cfit')) {
			stage = 'completed';
			return;
		}
		isStartingSubtest = true;
		startError = '';
		try {
			const res = await assessmentApi.startTest('cfit', { subtestId: activeSubtest });
			assessment.syncServerClock(res.serverNow);
			if (pkg) {
				pkg = {
					...pkg,
					serverNow: res.serverNow,
					expiresAt: res.expiresAt,
					subtestExpiresAt: res.subtestExpiresAt ?? pkg.subtestExpiresAt
				};
			}
			const rem = syncSubtestClock(activeSubtest);
			if (rem <= 0) {
				stage = 'running';
				handleSubtestTimeout();
				return;
			}
			stage = 'running';
			assessment.setTestProgress('cfit', {
				status: 'in_progress',
				answeredCount: totalAnsweredCount,
				totalCount: totalCfitItems
			});
			persistAutosave();
			scrollToTop();
		} catch (err) {
			startError =
				err instanceof Error ? err.message : 'Gagal memulai subtes. Silakan coba lagi.';
		} finally {
			isStartingSubtest = false;
		}
	}

	function advanceToNextSubtest() {
		showNextSubtestModal = false;
		startError = '';
		lockedSubtests[activeSubtest] = true;
		if (activeSubtest < subtests.length - 1) {
			activeSubtest += 1;
			activeQ = 0;
			stage = 'practice';
			persistAutosave();
			scrollToTop();
		} else {
			finishTest();
		}
	}

	function handleSubtestTimeout() {
		showNextSubtestModal = false;
		advanceToNextSubtest();
	}

	function pickPracticeOption(practiceId: string, pick: string) {
		if (!currentSub) return;
		const cur = practiceAnswers[practiceId] ? [...practiceAnswers[practiceId]] : [];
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
		practiceAnswers = { ...practiceAnswers, [practiceId]: updated };
	}

	function pickOption(pick: string) {
		if (!currentSub) return;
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
			answeredCount: totalAnsweredCount,
			totalCount: totalCfitItems
		});
	}

	function nextQuestion() {
		if (!currentSub) return;
		if (activeQ < currentSub.totalQ - 1) {
			activeQ += 1;
			persistAutosave();
		} else if (!isSubtestComplete && firstIncompleteQ !== null) {
			activeQ = firstIncompleteQ;
			persistAutosave();
		} else if (activeSubtest < subtests.length - 1) {
			showNextSubtestModal = true;
		} else {
			confirmFinishOpen = true;
		}
	}

	function prevQuestion() {
		if (activeQ > 0) {
			activeQ -= 1;
			persistAutosave();
		}
	}

	async function submitCompletedResult() {
		if (isSubmittingResult || assessment.isTestCompleted('cfit')) return;
		isSubmittingResult = true;
		submitError = '';
		const totalAns = totalAnsweredCount;
		const summary = `${totalAns}/${totalCfitItems} soal (4 subtest)`;
		const completedAt = pendingCompletedAt ?? new Date().toISOString();
		pendingCompletedAt = completedAt;

		try {
			await assessmentApi.submitTestResult({
				testId: 'cfit',
				participantType: assessment.participantType,
				username: assessment.username,
				answeredCount: totalAns,
				totalCount: totalCfitItems,
				answers,
				completedAt,
				summary
			});
			assessment.completeTest(
				'cfit',
				totalAns,
				totalCfitItems,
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
		showNextSubtestModal = false;
		lockedSubtests = Array.from({ length: subtests.length }, () => true);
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
					onclick={() => void loadCfit()}
					class="px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
				>
					Coba Lagi
				</button>
			</div>
		</main>
	{:else if stage === 'intro'}
		<TestHeader title="Cognitive" subtitle="Penalaran Pola Visual • 4 Subtest" exitHref="/" />

		<main class="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-4 md:px-8 py-8 md:py-12 flex items-center">
			<!-- Hero Row -->
			<section class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center w-full">
				<div class="lg:col-span-5 flex justify-center">
					<div class="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
						<svg viewBox="0 0 380 280" fill="none" class="w-full h-auto text-slate-800 dark:text-slate-100" aria-hidden="true">
							<rect x="16" y="16" width="348" height="248" rx="18" fill="rgba(99,102,241,0.06)" stroke="rgba(99,102,241,0.35)" stroke-width="2" />
							<rect x="16" y="16" width="348" height="36" rx="16" fill="#4f46e5" />
							<circle cx="38" cy="34" r="4.5" fill="#fbbf24" />
							<circle cx="54" cy="34" r="4.5" fill="#c7d2fe" />
							<text x="72" y="38" fill="#ffffff" font-family="sans-serif" font-weight="700" font-size="11">COGNITIVE • 4 SUBTEST</text>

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
							<text x="50" y="169" fill="#6366f1" font-family="sans-serif" font-weight="800" font-size="10">SUBTEST 1 &amp; 3</text>
							<text x="50" y="184" fill="currentColor" font-family="sans-serif" font-weight="600" font-size="10">Deret &amp; Matriks Pola</text>

							<rect x="192" y="150" width="142" height="44" rx="10" fill="rgba(245,158,11,0.12)" stroke="#f59e0b" stroke-width="1.5" />
							<text x="206" y="169" fill="#d97706" font-family="sans-serif" font-weight="800" font-size="10">SUBTEST 2 &amp; 4</text>
							<text x="206" y="184" fill="currentColor" font-family="sans-serif" font-weight="600" font-size="10">Klasifikasi &amp; Topologi</text>

							<!-- Strip -->
							<rect x="36" y="210" width="298" height="36" rx="10" fill="rgba(148,163,184,0.12)" />
							<circle cx="62" cy="228" r="10" fill="none" stroke="currentColor" stroke-width="1.8" />
							<rect x="55" y="221" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" />
							<circle cx="62" cy="228" r="3" fill="#f59e0b" />
							<text x="84" y="232" fill="currentColor" font-family="sans-serif" font-weight="700" font-size="11">4 Bagian • 50 Soal • Memiliki Batas Waktu</text>
						</svg>
					</div>
				</div>

				<div class="lg:col-span-7 space-y-5">
					<div class="space-y-2">
						<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
							4 Subtest • 50 Soal • Memiliki Batas Waktu Pengerjaan
						</span>
						<h1 class="text-2xl md:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
							Cognitive
						</h1>
						<p class="text-xs md:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
							Pada tes ini, Anda akan mengerjakan beberapa jenis soal yang berisi gambar dan pola. Tugas Anda adalah mengamati gambar, memahami pola atau hubungan antar gambar, kemudian memilih jawaban yang paling tepat.
						</p>
					</div>

					<ul class="space-y-2.5 text-xs md:text-sm text-slate-700 dark:text-slate-300">
						{#each [
							'Setiap bagian diawali halaman contoh dan soal latihan agar Anda memahami pola pengerjaannya sebelum waktu tes inti dimulai.',
							'Bacalah petunjuk dengan teliti dan kerjakan soal sesuai jumlah pilihan jawaban (Subtest 2 memilih tepat 2 gambar).',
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
						onclick={enterPracticeForActiveSubtest}
						class="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-black shadow-lg shadow-indigo-600/25 transition-all inline-flex items-center gap-2 cursor-pointer active:scale-95"
					>
						<span>Mulai Tes Cognitive</span>
						<span class="material-symbols-outlined text-base">arrow_forward</span>
					</button>
				</div>
			</section>
		</main>
	{:else if stage === 'practice' && currentSub}
		<TestHeader
			title="Cognitive"
			subtitle="{currentSub.name} • Contoh & Latihan"
			blockNavigation={activeSubtest > 0}
			exitHref="/"
		/>

		<main class="flex-1 max-w-4xl w-full mx-auto px-3 sm:px-4 md:px-8 py-5 sm:py-8 space-y-6">
			<!-- Subtest Stepper -->
			<ol aria-label="Urutan subtes Cognitive" class="flex flex-wrap items-center gap-1.5 sm:gap-2">
				{#each subtests as sub}
					{@const isCur = sub.id === activeSubtest}
					{@const isLocked = lockedSubtests[sub.id] || sub.id < activeSubtest}
					<li
						aria-current={isCur ? 'step' : undefined}
						class="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold select-none transition-all {isCur
							? 'bg-indigo-600 text-white shadow-sm'
							: isLocked
								? 'bg-slate-100 dark:bg-slate-800/70 text-slate-400 dark:text-slate-600 opacity-65'
								: 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border border-slate-200/80 dark:border-slate-800'}"
					>
						{#if isLocked}
							<span class="material-symbols-outlined text-xs">lock</span>
						{:else if !isCur}
							<span class="material-symbols-outlined text-xs">schedule</span>
						{/if}
						<span>{sub.name}</span>
					</li>
				{/each}
			</ol>

			<!-- Practice Page Header -->
			<section class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
				<div class="space-y-1">
					<div class="flex flex-wrap items-center gap-2">
						<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
							Contoh &amp; Latihan • {currentSub.name}
						</span>
					</div>
					<h1 class="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
						Pahami Contoh &amp; Coba Latihan {currentSub.name}
					</h1>
					<p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
						Pelajari contoh berikut dan kerjakan soal latihan untuk melihat jawaban benar beserta pembahasannya sebelum memulai <strong>{currentSub.totalQ} soal {currentSub.name}</strong>.
					</p>
				</div>
			</section>

			<!-- Example Card -->
			<section class="space-y-2.5">
				<div class="flex items-center justify-between px-1">
					<h2 class="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
						Petunjuk &amp; Contoh {currentSub.name}
					</h2>
				</div>
				<CfitExampleCard subtest={currentSub} example={pkg?.examples[activeSubtest]} />
			</section>

			<!-- Interactive Practice Questions -->
			{#if currentPractices.length > 0}
				<section class="space-y-4">
					<div class="flex items-center justify-between px-1">
						<h2 class="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
							Soal Latihan {currentSub.name}
						</h2>
						<span class="text-xs font-bold text-indigo-600 dark:text-indigo-400">
							{practiceAnsweredCount} / {currentPractices.length} Dijawab
						</span>
					</div>

					<div class="space-y-4">
						{#each currentPractices as practice (practice.id)}
							<CfitPracticeCard
								subtest={currentSub}
								{practice}
								selectedKeys={practiceAnswers[practice.id] ?? []}
								onPick={(key) => pickPracticeOption(practice.id, key)}
							/>
						{/each}
					</div>
				</section>
			{/if}

			<!-- Start Subtest CTA -->
			<section class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-sm space-y-3">
				<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
					<div class="flex items-start gap-3">
						<span class="material-symbols-outlined text-indigo-600 dark:text-indigo-400 text-xl mt-0.5 shrink-0 fill">timer</span>
						<div class="space-y-0.5">
							<p class="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
								Siap mengerjakan tes inti {currentSub.name}?
							</p>
							<p class="text-xs text-slate-500 dark:text-slate-400">
								Waktu pengerjaan untuk {currentSub.totalQ} soal {currentSub.name} akan langsung berjalan begitu Anda menekan tombol di samping.
							</p>
						</div>
					</div>

					<button
						type="button"
						disabled={isStartingSubtest}
						onclick={() => void startActiveSubtest()}
						class="w-full sm:w-auto shrink-0 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-black shadow-lg shadow-indigo-600/25 transition-all inline-flex items-center justify-center gap-2 cursor-pointer active:scale-95"
					>
						<span>{isStartingSubtest ? 'Memulai...' : `Mulai ${currentSub.name}`}</span>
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
	{:else if stage === 'running' && currentSub}
		<TestHeader
			title="Cognitive"
			subtitle={currentSub.sidebarLabel}
			progressBadge="{subtestAnsweredCount} / {currentSub.totalQ} Terjawab"
			showFinish={true}
			bind:confirmFinishOpen
			blockNavigation={true}
			onFinish={finishTest}
			answeredCount={totalAnsweredCount}
			totalCount={totalCfitItems}
			itemUnit="soal"
			exitHref="/"
		/>

		<main class="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 md:px-8 py-4 sm:py-6">
			<div class="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
				<!-- Left Main Question Card -->
				<section aria-label="Area soal Cognitive" class="lg:col-span-8 bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4 sm:space-y-5">
					<!-- Subtest Stepper (sequential, non-clickable) -->
					<ol aria-label="Urutan subtes Cognitive" class="flex flex-wrap items-center gap-1.5 sm:gap-2 border-b border-slate-100 dark:border-slate-800 pb-3 sm:pb-4">
						{#each subtests as sub}
							{@const isCur = sub.id === activeSubtest}
							{@const isLocked = lockedSubtests[sub.id] || sub.id < activeSubtest}
							<li
								aria-current={isCur ? 'step' : undefined}
								title={isLocked
									? `${sub.name} sudah terkunci`
									: isCur
										? `${sub.name} sedang dikerjakan`
										: `${sub.name} menunggu giliran`}
								class="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold select-none transition-all {isCur
									? 'bg-indigo-600 text-white shadow-sm'
									: isLocked
										? 'bg-slate-100 dark:bg-slate-800/70 text-slate-400 dark:text-slate-600 opacity-65'
										: 'bg-slate-100 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 border border-slate-200/80 dark:border-slate-700/80'}"
							>
								{#if isLocked}
									<span class="material-symbols-outlined text-xs">lock</span>
								{:else if !isCur}
									<span class="material-symbols-outlined text-xs">schedule</span>
								{/if}
								<span>{sub.name}</span>
							</li>
						{/each}
					</ol>

					<!-- Question Title -->
					<div class="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
						<h1 class="text-base sm:text-lg font-black text-slate-900 dark:text-white">
							Soal Nomor {activeQ + 1} ({currentSub.name})
						</h1>
						<span class="px-3 py-1 rounded-xl text-[11px] font-black bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 shrink-0">
							{currentSub.badge}
						</span>
					</div>

					<!-- Crisp SVG / Image Puzzle -->
					<div class="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3 sm:p-4 flex items-center justify-center overflow-x-auto">
						{#if currentItem}
							<CfitStimulusView
								stimulus={currentItem.stimulus}
								optionsMedia={currentItem.optionsMedia}
								layout={currentItem.layout}
								promptLabel={currentItem.promptLabel}
								optionKeys={currentSub.optionKeys}
								variant="exam"
								selectedKeys={selectedArr}
								protectMedia={true}
							/>
						{/if}
					</div>

					<!-- Option Buttons -->
					<div class="space-y-2.5">
						<div class="flex items-center justify-between text-xs">
							<span class="font-bold text-slate-800 dark:text-slate-200">Pilih Jawaban</span>
						</div>

						<div class="grid {currentSub.optionKeys.length === 6 ? 'grid-cols-6' : 'grid-cols-5'} gap-1.5 sm:gap-2.5">
							{#each currentSub.optionKeys as optKey}
								{@const isSel = selectedArr.includes(optKey)}
								<button
									type="button"
									aria-pressed={isSel}
									onclick={() => pickOption(optKey)}
									class="h-11 sm:h-12 rounded-xl sm:rounded-2xl border font-mono text-xs sm:text-sm font-black transition-all cursor-pointer {isSel ? 'bg-indigo-600 text-white border-indigo-600 shadow-md ring-2 ring-indigo-500/30' : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-400'}"
								>
									{optKey}
								</button>
							{/each}
						</div>
					</div>

					<!-- Bottom Prev / Next -->
					<div class="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 sm:gap-3">
						<button
							type="button"
							disabled={activeQ === 0}
							onclick={prevQuestion}
							class="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] sm:text-xs font-bold transition-all cursor-pointer"
						>
							<span class="material-symbols-outlined text-base">arrow_back</span>
							<span>Sebelumnya</span>
						</button>

						{#if activeQ < currentSub.totalQ - 1}
							<button
								type="button"
								onclick={nextQuestion}
								class="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] sm:text-xs font-bold shadow-md transition-all cursor-pointer"
							>
								<span>Berikutnya</span>
								<span class="material-symbols-outlined text-base">arrow_forward</span>
							</button>
						{:else if !isSubtestComplete}
							<button
								type="button"
								onclick={nextQuestion}
								class="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-white text-[11px] sm:text-xs font-bold shadow-md transition-all cursor-pointer"
							>
								<span class="material-symbols-outlined text-base">edit_note</span>
								<span>Lengkapi Soal Belum Dijawab</span>
							</button>
						{:else if activeSubtest < subtests.length - 1}
							<button
								type="button"
								onclick={nextQuestion}
								class="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] sm:text-xs font-bold shadow-md transition-all cursor-pointer"
							>
								<span>Lanjut Subtes Berikutnya</span>
								<span class="material-symbols-outlined text-base">arrow_forward</span>
							</button>
						{:else}
							<button
								type="button"
								onclick={nextQuestion}
								class="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-[11px] sm:text-xs font-black shadow-md transition-all cursor-pointer"
							>
								<span>Selesaikan Tes Cognitive</span>
								<span class="material-symbols-outlined text-base">check_circle</span>
							</button>
						{/if}
					</div>
				</section>

				<!-- Right Sidebar -->
				<aside class="lg:col-span-4 space-y-4 sm:space-y-5">
					<div class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 sm:p-5 shadow-sm space-y-2.5">
						<span class="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Tipe Soal</span>
						<div class="px-4 py-2.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 text-center">
							<span class="text-sm font-black text-indigo-700 dark:text-indigo-300">{currentSub.sidebarLabel}</span>
						</div>
					</div>

					<div class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
						<div class="flex flex-wrap items-center justify-between gap-2">
							<h2 class="text-sm font-black text-slate-900 dark:text-white">Daftar Soal</h2>
							<div class="flex flex-wrap items-center gap-2.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
								<span class="inline-flex items-center gap-1">
									<span class="w-2.5 h-2.5 rounded-sm bg-indigo-600"></span>Terjawab
								</span>
								<span class="inline-flex items-center gap-1">
									<span class="w-2.5 h-2.5 rounded-sm bg-amber-500"></span>Aktif
								</span>
							</div>
						</div>

						<div class="grid grid-cols-5 sm:grid-cols-7 lg:grid-cols-5 gap-1.5 sm:gap-2">
							{#each Array.from({ length: currentSub.totalQ }) as _, idx}
								{@const arr = answers[`${activeSubtest}-${idx}`] ?? []}
								{@const isAct = idx === activeQ}
								{@const isAnswered = arr.length > 0}
								<button
									type="button"
									onclick={() => {
										activeQ = idx;
										persistAutosave();
									}}
									class="h-10 rounded-xl border font-mono text-xs font-bold tabular-nums flex items-center justify-center transition-all cursor-pointer {isAct
										? 'bg-amber-500 text-white border-amber-500 ring-2 ring-amber-500/30 shadow-sm'
										: isAnswered
											? 'bg-indigo-600 text-white border-indigo-600'
											: 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'}"
								>
									{idx + 1}{#if arr.length > 0}<sup class="ml-0.5 text-[10px] font-black">{arr.join('')}</sup>{/if}
								</button>
							{/each}
						</div>
					</div>
				</aside>
			</div>
		</main>

		{#if showNextSubtestModal}
			<div
				class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
				transition:fade={{ duration: 150 }}
			>
				<button
					type="button"
					tabindex="-1"
					aria-label="Tutup dialog lanjut subtes"
					onclick={() => (showNextSubtestModal = false)}
					class="absolute inset-0 cursor-default"
				></button>

				<div
					bind:this={nextSubtestDialogEl}
					role="dialog"
					aria-modal="true"
					aria-labelledby="cfit-next-subtest-title"
					class="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5 text-center"
				>
					<div class="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/50 text-indigo-600 dark:text-indigo-400">
						<span class="material-symbols-outlined text-3xl">lock_clock</span>
					</div>

					<div class="space-y-1.5">
						<h2 id="cfit-next-subtest-title" class="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
							Lanjut ke {subtests[activeSubtest + 1]?.name}?
						</h2>
						<p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
							Setelah melanjutkan, <strong>{currentSub.name}</strong> akan terkunci permanen dan Anda akan masuk ke halaman <strong>Contoh &amp; Latihan {subtests[activeSubtest + 1]?.name}</strong> sebelum tes inti dimulai.
						</p>
					</div>

					<div class="flex flex-col-reverse sm:flex-row items-center gap-2.5 pt-1">
						<button
							type="button"
							onclick={() => (showNextSubtestModal = false)}
							class="w-full sm:flex-1 py-2.5 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer"
						>
							Periksa Kembali
						</button>
						<button
							type="button"
							onclick={advanceToNextSubtest}
							class="w-full sm:flex-1 py-2.5 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black shadow-md transition-all cursor-pointer active:scale-95"
						>
							Ya, Lanjut Subtes
						</button>
					</div>
				</div>
			</div>
		{/if}
	{:else}
		<TestHeader title="Cognitive" exitHref="/" exitLabel="Dashboard" />
		<TestCompletionCard
			testTitle="Tes Cognitive"
			message="Seluruh jawaban Anda dari Subtest 1 hingga Subtest 4 telah berhasil dikirim dan tersimpan dengan aman di sistem BCS Assessment PT Buana Centra Swakarsa."
			summaryLabel="Total Soal Terjawab (4 Subtest)"
			summaryValue="{Math.max(totalAnsweredCount, assessment.getTestProgress('cfit').answeredCount)} / {totalCfitItems} Soal"
			isSubmitting={isSubmittingResult}
			{submitError}
			onRetrySubmit={() => void submitCompletedResult()}
		/>
	{/if}
</div>

<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import TestHeader from '$lib/components/TestHeader.svelte';
	import TestCompletionCard from '$lib/components/TestCompletionCard.svelte';
	import { assessmentApi } from '$lib/services/assessmentApi';
	import { assessment } from '$lib/stores/assessment.svelte';
	import type { KraepelinBankDto } from '$lib/types/assessment';
	import {
		attachBeforeUnloadGuard,
		hasOpenDialog,
		parseIsoTimestamp,
		readExamAutosave,
		writeExamAutosave
	} from '$lib/utils/exam';

	type Stage = 'intro' | 'running' | 'completed';

	let bank = $state<KraepelinBankDto | null>(null);
	let loading = $state(true);
	let loadError = $state<string | null>(null);

	let stage = $state<Stage>('intro');
	let showNumpad = $state(true);
	let confirmFinishOpen = $state(false);
	let isSubmittingResult = $state(false);
	let submitError = $state('');
	let pendingCompletedAt = $state<string | null>(null);

	const columns = $derived(bank?.columns ?? []);
	const totalCols = $derived(bank?.totalCols ?? 0);
	const rowsPerCol = $derived(bank?.rowsPerCol ?? 0);
	const secondsPerCol = $derived(bank?.secondsPerCol ?? 15);
	const colsPerSession = $derived(bank?.colsPerSession ?? 3);

	// Answer map: key = `${colIdx}-${rowIdx}`
	let answers = $state<Record<string, string>>({});

	// Sliding queue state (active column always positioned in center slot: Review - Aktif - Next)
	let viewportEl = $state<HTMLElement | null>(null);
	let activeColIndex = $state(0);
	let furthestColIndex = $state(0);
	let activeRow = $state(0);
	let colRemainingMs = $state<number[]>([]);
	let colDeadlines = $state<(number | null)[]>([]);
	let lockedCols = $state<boolean[]>([]);

	// Non-reactive wall-clock tracking to avoid timer drift
	let colStartedAt = 0;
	let colBaseRemainingMs = 0;
	let activeColEndsAt: number | null = null;
	let overallExpiresAt: number | null = null;
	let inputGuardUntil = 0;

	// Transient UX feedback cues
	let slideNotice = $state<string | null>(null);
	let slideNoticeTimer: ReturnType<typeof setTimeout> | null = null;
	let arrivalColPulse = $state<number | null>(null);
	let arrivalPulseTimer: ReturnType<typeof setTimeout> | null = null;

	const visibleStartCol = $derived(Math.max(1, activeColIndex));
	const visibleEndCol = $derived(Math.min(totalCols, activeColIndex + 2));
	const progressPct = $derived(Math.round(((furthestColIndex + 1) / totalCols) * 100));
	const isReviewingEarlier = $derived(
		activeColIndex < furthestColIndex && !lockedCols[activeColIndex]
	);
	const prevUnlockedCol = $derived(
		activeColIndex > 0 && !lockedCols[activeColIndex - 1] ? activeColIndex - 1 : null
	);

	const totalAnswered = $derived(Object.keys(answers).length);
	const touchedColsCount = $derived(
		new Set(Object.keys(answers).map((k) => k.split('-')[0])).size
	);
	const correctAnswered = $derived(
		Object.entries(answers).filter(([key, val]) => {
			const [cStr, rStr] = key.split('-');
			const c = Number(cStr);
			const r = Number(rStr);
			const col = columns[c];
			if (!col || r + 1 >= col.length) return false;
			return String((col[r] + col[r + 1]) % 10) === val;
		}).length
	);
	const accuracyPct = $derived(
		totalAnswered > 0 ? Math.round((correctAnswered / totalAnswered) * 100) : 0
	);

	async function loadKraepelin() {
		loading = true;
		loadError = null;
		try {
			const loaded = await assessmentApi.getKraepelinBank();
			bank = loaded;
			assessment.syncServerClock(loaded.serverNow);
			overallExpiresAt = parseIsoTimestamp(loaded.expiresAt);

			const parsed = readExamAutosave<{
				stage: Stage;
				answers: Record<string, string>;
				colRemainingMs: number[];
				colDeadlines?: (number | null)[];
				lockedCols: boolean[];
				activeColIndex: number;
				furthestColIndex: number;
				activeColEndsAt: number | null;
			}>(assessment.getAutosaveKey('kraepelin'));

			colRemainingMs = Array.from({ length: loaded.totalCols }, () => loaded.secondsPerCol * 1000);
			colDeadlines = Array.from({ length: loaded.totalCols }, () => null);
			lockedCols = Array.from({ length: loaded.totalCols }, () => false);
			activeRow = loaded.rowsPerCol - 2;

			if (parsed) {
				if (parsed.answers && typeof parsed.answers === 'object') {
					answers = parsed.answers;
				}
				if (
					Array.isArray(parsed.colRemainingMs) &&
					parsed.colRemainingMs.length === loaded.totalCols &&
					parsed.colRemainingMs.every((n: unknown) => typeof n === 'number' && Number.isFinite(n))
				) {
					colRemainingMs = parsed.colRemainingMs.map((n: number) =>
						Math.max(0, Math.min(loaded.secondsPerCol * 1000, n))
					);
				}
				if (
					Array.isArray(parsed.colDeadlines) &&
					parsed.colDeadlines.length === loaded.totalCols &&
					parsed.colDeadlines.every(
						(n: unknown) => n === null || (typeof n === 'number' && Number.isFinite(n))
					)
				) {
					colDeadlines = parsed.colDeadlines;
				}
				if (
					Array.isArray(parsed.lockedCols) &&
					parsed.lockedCols.length === loaded.totalCols &&
					parsed.lockedCols.every((b: unknown) => typeof b === 'boolean')
				) {
					lockedCols = parsed.lockedCols;
				}
				if (
					typeof parsed.activeColIndex === 'number' &&
					Number.isInteger(parsed.activeColIndex) &&
					parsed.activeColIndex >= 0 &&
					parsed.activeColIndex < loaded.totalCols
				) {
					activeColIndex = parsed.activeColIndex;
				}
				if (
					typeof parsed.furthestColIndex === 'number' &&
					Number.isInteger(parsed.furthestColIndex) &&
					parsed.furthestColIndex >= 0 &&
					parsed.furthestColIndex < loaded.totalCols
				) {
					furthestColIndex = Math.max(activeColIndex, parsed.furthestColIndex);
				} else {
					furthestColIndex = activeColIndex;
				}
				if (typeof parsed.activeColEndsAt === 'number' && Number.isFinite(parsed.activeColEndsAt)) {
					activeColEndsAt = parsed.activeColEndsAt;
				}

				if (assessment.isTestCompleted('kraepelin')) {
					stage = 'completed';
					return;
				}
				if (parsed.stage === 'completed') {
					stage = 'completed';
					void submitCompletedResult();
					return;
				}

				if (parsed.stage === 'running') {
					const now = assessment.getAuthoritativeNow();
					if (overallExpiresAt !== null && overallExpiresAt <= now) {
						finishTest();
						return;
					}
					for (let i = 0; i < loaded.totalCols; i++) {
						if (colDeadlines[i] !== null && colDeadlines[i]! <= now) {
							colRemainingMs[i] = 0;
							lockedCols[i] = true;
						}
					}
					while (activeColEndsAt !== null && activeColEndsAt <= now) {
						const expiredAt = activeColEndsAt;
						colRemainingMs[activeColIndex] = 0;
						lockedCols[activeColIndex] = true;
						const nextIdx = findNextUnlockedCol(activeColIndex);
						if (nextIdx !== null) {
							activeColIndex = nextIdx;
							furthestColIndex = Math.max(furthestColIndex, nextIdx);
							if (colDeadlines[nextIdx] === null) {
								colDeadlines[nextIdx] = expiredAt + colRemainingMs[nextIdx];
							}
							activeColEndsAt = colDeadlines[nextIdx];
						} else {
							activeColEndsAt = null;
							finishTest();
							return;
						}
					}

					if (lockedCols[activeColIndex]) {
						const nextIdx = findNextUnlockedCol(activeColIndex) ?? findNextUnlockedCol(-1);
						if (nextIdx === null) {
							finishTest();
							return;
						}
						activeColIndex = nextIdx;
						furthestColIndex = Math.max(furthestColIndex, nextIdx);
						if (colDeadlines[nextIdx] === null) {
							colDeadlines[nextIdx] = now + colRemainingMs[nextIdx];
						}
						activeColEndsAt = colDeadlines[nextIdx];
					} else {
						if (colDeadlines[activeColIndex] === null) {
							colDeadlines[activeColIndex] = activeColEndsAt ?? now + colRemainingMs[activeColIndex];
						}
						activeColEndsAt = colDeadlines[activeColIndex];
					}

					const rem = Math.max(0, activeColEndsAt! - now);
					colRemainingMs[activeColIndex] = rem;
					colBaseRemainingMs = rem;
					colStartedAt = now;
					activeRow = getResumeRow(activeColIndex);
					stage = 'running';
					persistAutosave();
					return;
				}
			}

			if (assessment.isTestCompleted('kraepelin')) {
				stage = 'completed';
			}
		} catch (err) {
			loadError = err instanceof Error ? err.message : 'Gagal memuat bank angka Performance.';
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void loadKraepelin();
	});

	onDestroy(() => {
		if (slideNoticeTimer) clearTimeout(slideNoticeTimer);
		if (arrivalPulseTimer) clearTimeout(arrivalPulseTimer);
	});

	// Per-column wall-clock timer (15s per column, silent / no visible timer)
	$effect(() => {
		if (stage !== 'running') return;
		const id = setInterval(() => {
			const now = assessment.getAuthoritativeNow();
			if (overallExpiresAt !== null && now >= overallExpiresAt) {
				finishTest();
				return;
			}
			let lockedAnyBackground = false;
			for (let i = 0; i < totalCols; i++) {
				if (!lockedCols[i] && colDeadlines[i] !== null && now >= colDeadlines[i]!) {
					if (i === activeColIndex) {
						handleColumnTimeout();
						return;
					}
					colRemainingMs[i] = 0;
					lockedCols[i] = true;
					lockedAnyBackground = true;
				}
			}
			if (lockedAnyBackground) {
				persistAutosave();
			}
			if (now - colStartedAt >= colBaseRemainingMs) {
				handleColumnTimeout();
			}
		}, 100);
		return () => clearInterval(id);
	});

	$effect(() => {
		const shouldProtect = stage === 'running' || isSubmittingResult || Boolean(submitError);
		if (!shouldProtect) return;
		return attachBeforeUnloadGuard(
			() => stage === 'running' || isSubmittingResult || Boolean(submitError)
		);
	});

	// Auto-scroll active pair cell smoothly into view vertically (never shift horizontal viewport)
	$effect(() => {
		if (stage !== 'running' || typeof document === 'undefined' || typeof window === 'undefined') return;
		const col = activeColIndex;
		const row = activeRow;
		if (viewportEl && viewportEl.scrollLeft !== 0) {
			viewportEl.scrollLeft = 0;
		}
		const el = document.querySelector<HTMLElement>(`[data-kraepelin-cell="${col}-${row}"]`);
		if (!el) return;
		const rect = el.getBoundingClientRect();
		const targetTop = Math.max(
			0,
			window.scrollY + rect.top - window.innerHeight / 2 + rect.height / 2
		);
		window.scrollTo({ top: targetTop, behavior: 'smooth' });
	});

	// Keyboard input listener during running stage
	$effect(() => {
		if (stage !== 'running') return;
		function onKeyDown(e: KeyboardEvent) {
			if (hasOpenDialog()) return;
			if (/^[0-9]$/.test(e.key)) {
				e.preventDefault();
				submitDigit(e.key);
			} else if (e.key === 'Backspace') {
				e.preventDefault();
				handleBackspace();
			} else if (e.key === 'ArrowLeft' && prevUnlockedCol !== null) {
				e.preventDefault();
				handleReviewPrevCol();
			}
		}
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	});

	function showSlideNotice(message: string) {
		slideNotice = message;
		if (slideNoticeTimer) clearTimeout(slideNoticeTimer);
		slideNoticeTimer = setTimeout(() => {
			slideNotice = null;
			slideNoticeTimer = null;
		}, 1800);
	}

	function triggerArrivalPulse(colIdx: number) {
		arrivalColPulse = colIdx;
		if (arrivalPulseTimer) clearTimeout(arrivalPulseTimer);
		arrivalPulseTimer = setTimeout(() => {
			arrivalColPulse = null;
			arrivalPulseTimer = null;
		}, 400);
	}

	function getResumeRow(colIdx: number): number {
		for (let r = rowsPerCol - 2; r >= 0; r--) {
			if (answers[`${colIdx}-${r}`] === undefined) {
				return r;
			}
		}
		return 0;
	}

	function findNextUnlockedCol(fromIdx: number): number | null {
		for (let i = fromIdx + 1; i < totalCols; i++) {
			if (!lockedCols[i]) return i;
		}
		return null;
	}

	function snapshotCurrentColTime(): number {
		const now = assessment.getAuthoritativeNow();
		const deadline = colDeadlines[activeColIndex];
		const remaining =
			deadline !== null
				? Math.max(0, deadline - now)
				: Math.max(0, colBaseRemainingMs - (now - colStartedAt));
		colRemainingMs[activeColIndex] = remaining;
		activeColEndsAt = null;
		if (remaining <= 0) {
			lockedCols[activeColIndex] = true;
		}
		return remaining;
	}

	function persistAutosave() {
		writeExamAutosave(assessment.getAutosaveKey('kraepelin'), {
			stage,
			activeColIndex,
			furthestColIndex,
			activeRow,
			colRemainingMs: [...colRemainingMs],
			colDeadlines: [...colDeadlines],
			lockedCols: [...lockedCols],
			activeColEndsAt,
			answers,
			updatedAt: Date.now()
		});
	}

	function switchToCol(
		targetIdx: number,
		options?: { row?: number; isAutoTimeout?: boolean }
	) {
		if (targetIdx < 0 || targetIdx >= totalCols || lockedCols[targetIdx]) return;
		const now = assessment.getAuthoritativeNow();
		if (colDeadlines[targetIdx] === null) {
			colDeadlines[targetIdx] = now + colRemainingMs[targetIdx];
		}
		const rem = Math.max(0, colDeadlines[targetIdx]! - now);
		if (rem <= 0) {
			colRemainingMs[targetIdx] = 0;
			lockedCols[targetIdx] = true;
			const nextIdx = findNextUnlockedCol(targetIdx);
			if (nextIdx !== null) {
				switchToCol(nextIdx, options);
			} else {
				finishTest();
			}
			return;
		}
		activeColIndex = targetIdx;
		if (targetIdx > furthestColIndex) {
			furthestColIndex = targetIdx;
		}
		activeRow = options?.row ?? getResumeRow(targetIdx);
		colRemainingMs[targetIdx] = rem;
		colBaseRemainingMs = rem;
		colStartedAt = now;
		activeColEndsAt = colDeadlines[targetIdx]!;
		triggerArrivalPulse(targetIdx);

		if (options?.isAutoTimeout) {
			inputGuardUntil = colStartedAt + 180;
		}

		assessment.setTestProgress('kraepelin', {
			status: 'in_progress',
			answeredCount: Math.min(totalCols, furthestColIndex + 1),
			totalCount: totalCols
		});
		persistAutosave();
	}

	function handleColumnTimeout() {
		if (stage !== 'running') return;
		colRemainingMs[activeColIndex] = 0;
		lockedCols[activeColIndex] = true;
		if (colDeadlines[activeColIndex] === null) {
			colDeadlines[activeColIndex] = assessment.getAuthoritativeNow();
		}
		activeColEndsAt = null;
		const expiredNum = activeColIndex + 1;
		const nextIdx = findNextUnlockedCol(activeColIndex);
		if (nextIdx !== null) {
			showSlideNotice(`Kolom ${expiredNum} terkunci — bergeser ke Kolom ${nextIdx + 1}`);
			switchToCol(nextIdx, { isAutoTimeout: true });
		} else {
			finishTest();
		}
	}

	function startTest() {
		if (assessment.isTestCompleted('kraepelin')) {
			stage = 'completed';
			return;
		}
		if (lockedCols[activeColIndex]) {
			const nextIdx = findNextUnlockedCol(activeColIndex) ?? findNextUnlockedCol(-1);
			if (nextIdx !== null) {
				activeColIndex = nextIdx;
			} else {
				answers = {};
				activeColIndex = 0;
				furthestColIndex = 0;
				colRemainingMs = Array.from({ length: totalCols }, () => secondsPerCol * 1000);
				colDeadlines = Array.from({ length: totalCols }, () => null);
				lockedCols = Array.from({ length: totalCols }, () => false);
			}
		}
		if (activeColIndex > furthestColIndex) {
			furthestColIndex = activeColIndex;
		}
		const now = assessment.getAuthoritativeNow();
		if (overallExpiresAt !== null && now >= overallExpiresAt) {
			finishTest();
			return;
		}
		if (colDeadlines[activeColIndex] === null) {
			colDeadlines[activeColIndex] = now + colRemainingMs[activeColIndex];
		}
		let rem = Math.max(0, colDeadlines[activeColIndex]! - now);
		while (rem <= 0) {
			colRemainingMs[activeColIndex] = 0;
			lockedCols[activeColIndex] = true;
			const nextIdx = findNextUnlockedCol(activeColIndex);
			if (nextIdx === null) {
				finishTest();
				return;
			}
			activeColIndex = nextIdx;
			if (activeColIndex > furthestColIndex) {
				furthestColIndex = activeColIndex;
			}
			if (colDeadlines[activeColIndex] === null) {
				colDeadlines[activeColIndex] = now + colRemainingMs[activeColIndex];
			}
			rem = Math.max(0, colDeadlines[activeColIndex]! - now);
		}
		activeRow = getResumeRow(activeColIndex);
		colRemainingMs[activeColIndex] = rem;
		colBaseRemainingMs = rem;
		colStartedAt = now;
		activeColEndsAt = colDeadlines[activeColIndex]!;
		stage = 'running';
		assessment.setTestProgress('kraepelin', {
			status: 'in_progress',
			answeredCount: Math.min(totalCols, furthestColIndex + 1),
			totalCount: totalCols
		});
		persistAutosave();
	}

	function submitDigit(digit: string) {
		if (stage !== 'running') return;
		if (assessment.getAuthoritativeNow() < inputGuardUntil) return;
		if (lockedCols[activeColIndex]) return;

		answers = { ...answers, [`${activeColIndex}-${activeRow}`]: digit };
		if (activeRow > 0) {
			activeRow -= 1;
			persistAutosave();
		} else {
			// Completed before 15s expired: preserve remaining time & keep unlocked for review
			snapshotCurrentColTime();
			const nextIdx = findNextUnlockedCol(activeColIndex);
			if (nextIdx !== null) {
				switchToCol(nextIdx);
			} else {
				finishTest();
			}
		}
	}

	function handleBackspace() {
		if (stage !== 'running') return;
		if (assessment.getAuthoritativeNow() < inputGuardUntil) return;
		if (lockedCols[activeColIndex]) return;

		if (answers[`${activeColIndex}-${activeRow}`] !== undefined && activeRow === 0) {
			const copy = { ...answers };
			delete copy[`${activeColIndex}-0`];
			answers = copy;
			persistAutosave();
			return;
		}

		if (activeRow < rowsPerCol - 2) {
			activeRow += 1;
			const copy = { ...answers };
			delete copy[`${activeColIndex}-${activeRow}`];
			answers = copy;
			persistAutosave();
			return;
		}

		// At bottom row of current column
		if (answers[`${activeColIndex}-${activeRow}`] !== undefined) {
			const copy = { ...answers };
			delete copy[`${activeColIndex}-${activeRow}`];
			answers = copy;
			persistAutosave();
			return;
		}

		if (activeColIndex > 0 && !lockedCols[activeColIndex - 1]) {
			snapshotCurrentColTime();
			switchToCol(activeColIndex - 1, { row: 0 });
		}
	}

	function handleReviewPrevCol() {
		if (stage !== 'running' || prevUnlockedCol === null) return;
		snapshotCurrentColTime();
		switchToCol(prevUnlockedCol, { row: 0 });
	}

	function handleReviewCol(colIdx: number, row?: number) {
		if (stage !== 'running' || colIdx < 0 || colIdx >= totalCols || lockedCols[colIdx]) return;
		snapshotCurrentColTime();
		switchToCol(colIdx, { row: row !== undefined ? Math.min(row, rowsPerCol - 2) : 0 });
	}

	function handleSelectRow(colIdx: number, rIdx: number) {
		if (stage !== 'running') return;
		if (colIdx !== activeColIndex || lockedCols[colIdx]) return;
		activeRow = Math.min(rIdx, rowsPerCol - 2);
	}

	function handleNextCol() {
		if (stage !== 'running') return;
		snapshotCurrentColTime();
		const nextIdx = findNextUnlockedCol(activeColIndex);
		if (nextIdx !== null) {
			switchToCol(nextIdx);
		} else {
			finishTest();
		}
	}

	function handleNextSession() {
		if (stage !== 'running') return;
		const now = assessment.getAuthoritativeNow();
		snapshotCurrentColTime();
		let target: number | null = null;
		for (let i = activeColIndex + colsPerSession; i < totalCols; i++) {
			if (!lockedCols[i]) {
				target = i;
				break;
			}
		}
		if (target === null) {
			target = findNextUnlockedCol(activeColIndex);
		}
		if (target !== null) {
			for (let i = 0; i < target; i++) {
				lockedCols[i] = true;
				colRemainingMs[i] = 0;
				if (colDeadlines[i] === null) colDeadlines[i] = now;
			}
			switchToCol(target);
		} else {
			for (let i = 0; i < totalCols; i++) {
				lockedCols[i] = true;
				colRemainingMs[i] = 0;
				if (colDeadlines[i] === null) colDeadlines[i] = now;
			}
			finishTest();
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

	async function submitCompletedResult() {
		if (isSubmittingResult || assessment.isTestCompleted('kraepelin')) return;
		isSubmittingResult = true;
		submitError = '';
		const touchedCols = new Set(Object.keys(answers).map((k) => k.split('-')[0])).size;
		const summary = `${totalAnswered} penjumlahan (${accuracyPct}% akurat)`;
		const completedAt = pendingCompletedAt ?? new Date().toISOString();
		pendingCompletedAt = completedAt;

		try {
			await assessmentApi.submitTestResult({
				testId: 'kraepelin',
				participantType: assessment.participantType,
				username: assessment.username,
				answeredCount: touchedCols,
				totalCount: totalCols,
				answers,
				completedAt,
				summary
			});
			assessment.completeTest(
				'kraepelin',
				touchedCols,
				totalCols,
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
		activeColEndsAt = null;
		persistAutosave();
		void submitCompletedResult();
	}
</script>

<svelte:head>
	<title>Performance | BCS Assessment</title>
</svelte:head>

<div class="min-h-screen flex flex-col">
	{#if loading}
		<TestHeader title="Performance" subtitle="Memuat Bank Angka..." exitHref="/" />
		<main class="flex-1 flex items-center justify-center p-6">
			<div class="flex flex-col items-center gap-3 text-slate-500 dark:text-slate-400">
				<span class="material-symbols-outlined text-3xl animate-spin text-indigo-600 dark:text-indigo-400">progress_activity</span>
				<p class="text-xs font-bold">Menyiapkan modul Performance...</p>
			</div>
		</main>
	{:else if loadError}
		<TestHeader title="Performance" exitHref="/" />
		<main class="flex-1 flex items-center justify-center p-6">
			<div class="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 text-center space-y-4 shadow-lg">
				<span class="material-symbols-outlined text-3xl text-rose-500">error</span>
				<p class="text-sm font-bold text-slate-900 dark:text-white">{loadError}</p>
				<button
					type="button"
					onclick={() => void loadKraepelin()}
					class="px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
				>
					Coba Lagi
				</button>
			</div>
		</main>
	{:else if stage === 'intro'}
		<TestHeader title="Performance" subtitle="Tes Kecepatan, Ketelitian & Ketahanan" exitHref="/" />

		<main class="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-4 md:px-8 py-6 md:py-8 space-y-6 md:space-y-8">
			<!-- Header -->
			<div class="text-center max-w-2xl mx-auto space-y-2">
				<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
					50 Kolom • Memiliki Batas Waktu Pengerjaan
				</span>
				<h1 class="text-2xl md:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
					Performance
				</h1>
				<p class="text-xs md:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
					Tes ini terdiri dari beberapa lajur angka. Tugas Anda adalah menjumlahkan dua angka yang berdekatan dari bawah ke atas, lalu menuliskan angka satuannya (digit terakhir).
				</p>
			</div>

			<!-- Unified Card -->
			<section class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 sm:p-6 md:p-8 shadow-xl space-y-6">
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
						<rect x="140" y="87" width="24" height="20" rx="5" fill="rgba(245,158,11,0.16)" stroke="rgba(217,119,6,0.45)" stroke-width="1" />
						<text x="148" y="102" fill="#b45309" font-family="monospace" font-weight="800" font-size="13">2</text>
						<rect x="140" y="121" width="24" height="20" rx="5" fill="rgba(245,158,11,0.16)" stroke="rgba(217,119,6,0.45)" stroke-width="1" />
						<text x="148" y="136" fill="#b45309" font-family="monospace" font-weight="800" font-size="13">1</text>
						<rect x="140" y="155" width="24" height="20" rx="5" fill="rgba(245,158,11,0.16)" stroke="rgba(217,119,6,0.45)" stroke-width="1" />
						<text x="148" y="170" fill="#b45309" font-family="monospace" font-weight="800" font-size="13">0</text>

						<!-- Col 2 active -->
						<rect x="190" y="64" width="94" height="140" rx="12" fill="rgba(99,102,241,0.06)" stroke="#6366f1" stroke-width="1.5" />
						<rect x="199" y="69" width="28" height="60" rx="8" fill="rgba(244,63,94,0.10)" stroke="#fda4af" stroke-width="1.2" />
						<text x="208" y="88" fill="#e11d48" font-family="monospace" font-weight="800" font-size="18">5</text>
						<text x="208" y="122" fill="#e11d48" font-family="monospace" font-weight="800" font-size="18">9</text>
						<text x="208" y="156" fill="currentColor" font-family="monospace" font-weight="700" font-size="18">2</text>
						<text x="208" y="190" fill="currentColor" font-family="monospace" font-weight="700" font-size="18">6</text>

						<line x1="227" y1="99" x2="236" y2="99" stroke="#fb7185" stroke-width="2" />
						<rect x="236" y="88" width="28" height="22" rx="6" fill="#ffffff" stroke="#f43f5e" stroke-width="2" />
						<text x="245" y="104" fill="#e11d48" font-family="monospace" font-weight="800" font-size="14">4</text>
						<rect x="236" y="126" width="28" height="22" rx="6" fill="rgba(245,158,11,0.16)" stroke="rgba(217,119,6,0.45)" stroke-width="1" />
						<text x="245" y="142" fill="#b45309" font-family="monospace" font-weight="800" font-size="14">1</text>
						<rect x="236" y="160" width="28" height="22" rx="6" fill="rgba(245,158,11,0.16)" stroke="rgba(217,119,6,0.45)" stroke-width="1" />
						<text x="245" y="176" fill="#b45309" font-family="monospace" font-weight="800" font-size="14">8</text>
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
						<span>Setiap lajur memiliki batas waktu pengerjaan. Jika selesai lebih cepat, lajur langsung bergeser dan masih dapat ditinjau kembali; apabila waktu habis, lajur otomatis terkunci dan bergeser ke lajur berikutnya.</span>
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
			title="Performance"
			subtitle="Kerjakan dari Bawah ke Atas"
			progressBadge="Kolom {activeColIndex + 1} / {totalCols}"
			progressIcon="view_column"
			showFinish={true}
			bind:confirmFinishOpen
			blockNavigation={true}
			onFinish={finishTest}
			answeredCount={touchedColsCount}
			totalCount={totalCols}
			itemUnit="kolom"
			exitHref="/"
		>
			{#snippet extraActions()}
				<button
					type="button"
					onclick={() => (showNumpad = !showNumpad)}
					aria-label={showNumpad ? 'Sembunyikan Numpad' : 'Tampilkan Numpad'}
					title={showNumpad ? 'Sembunyikan Numpad' : 'Tampilkan Numpad'}
					class="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
				>
					<span class="material-symbols-outlined text-base">dialpad</span>
					<span class="hidden md:inline">Numpad</span>
				</button>
				<button
					type="button"
					onclick={toggleFullscreen}
					aria-label="Layar penuh"
					title="Mode Layar Penuh"
					class="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
				>
					<span class="material-symbols-outlined text-base">fullscreen</span>
					<span class="hidden md:inline">Fullscreen</span>
				</button>
			{/snippet}
		</TestHeader>

		<main class="flex-1 max-w-4xl w-full mx-auto px-2 sm:px-4 md:px-8 py-3 sm:py-5 space-y-3 sm:space-y-5">
			<!-- Progress Strip (no countdown/time indicator) -->
			<section class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl px-3.5 sm:px-5 py-3 sm:py-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
				<div class="space-y-2 min-w-0">
					<div class="flex flex-wrap items-center gap-2">
						<p class="text-sm font-black text-slate-900 dark:text-white">
							Kolom {activeColIndex + 1} dari {totalCols}
						</p>
						<span class="text-xs font-semibold text-slate-500 dark:text-slate-400">
							(Tampil: Kolom {visibleStartCol}–{visibleEndCol})
						</span>
						{#if slideNotice}
							<span
								role="status"
								aria-live="polite"
								class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-[11px] font-bold"
							>
								<span class="material-symbols-outlined text-xs">lock</span>
								<span>{slideNotice}</span>
							</span>
						{/if}
					</div>
					<div
						class="h-2 w-full sm:w-72 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
						role="progressbar"
						aria-valuenow={furthestColIndex + 1}
						aria-valuemin={1}
						aria-valuemax={totalCols}
						aria-label="Progres kolom tes Performance"
					>
						<div
							class="h-full rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 transition-all duration-300"
							style:width="{progressPct}%"
						></div>
					</div>
				</div>

				<button
					type="button"
					onclick={handleNextSession}
					class="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] sm:text-xs font-bold cursor-pointer self-start sm:self-auto shrink-0"
				>
					<span>Sesi Berikutnya</span>
					<span class="material-symbols-outlined text-base">skip_next</span>
				</button>
			</section>

			<!-- Sliding 3-Column Queue Sheet (Review - Aktif - Next) -->
			<section
				aria-label="Lembar soal Performance antrean 3 kolom"
				class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-2 sm:p-4 md:p-6 shadow-sm"
			>
				<div bind:this={viewportEl} class="kraepelin-viewport -mx-1 px-1 py-1">
					<div class="kraepelin-track" style:--active-col={activeColIndex}>
						<!-- 1 leading placeholder so Column 1 starts centered in slot 2: [Review kosong] - [Aktif] - [Next] -->
						<div
							aria-hidden="true"
							class="kraepelin-col rounded-xl sm:rounded-2xl border border-dashed border-slate-200/80 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-950/20 p-2 sm:p-3.5 flex flex-col items-center justify-center text-center select-none pointer-events-none"
						>
							<span class="material-symbols-outlined text-xl sm:text-2xl text-slate-300 dark:text-slate-700 mb-1">
								history
							</span>
							<p class="text-[10px] sm:text-[11px] font-bold text-slate-400 dark:text-slate-600">
								Review
							</p>
							<p class="text-[9px] sm:text-[10px] font-medium text-slate-400/80 dark:text-slate-600/80 mt-0.5">
								Belum ada
							</p>
						</div>

						{#each columns as col, colIdx (colIdx)}
							{@const rel = colIdx - activeColIndex}
							{@const isCurrentCol = rel === 0}
							{@const isLeftReviewCol = rel === -1}
							{@const isInRenderWindow = colIdx >= activeColIndex - 2 && colIdx <= activeColIndex + 2}
							{@const isLocked = lockedCols[colIdx]}
							{@const isClickableReview = isLeftReviewCol && !isLocked}
							<div
								aria-hidden={rel < -1 || rel > 1}
								class="kraepelin-col rounded-xl sm:rounded-2xl border p-1.5 sm:p-2.5 md:p-3.5 transition-all duration-300 {isCurrentCol
									? `border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/30 shadow-md opacity-100 scale-100 ${
											arrivalColPulse === colIdx
												? 'ring-4 ring-indigo-500/35'
												: 'ring-2 ring-indigo-500/15'
										}`
									: isClickableReview
										? 'border-amber-300/80 dark:border-amber-800/70 bg-amber-50/30 dark:bg-amber-950/20 opacity-90 hover:opacity-100 hover:border-amber-400'
										: isLeftReviewCol
											? 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 opacity-55 pointer-events-none select-none'
											: rel === 1
												? 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 opacity-70 pointer-events-none select-none'
												: 'border-slate-200/60 dark:border-slate-800/60 bg-slate-50/30 dark:bg-slate-950/20 opacity-25 scale-[0.97] pointer-events-none select-none'}"
							>
								{#if isInRenderWindow}
									<div class="flex items-center justify-between gap-1 pb-1.5 sm:pb-2 mb-1.5 sm:mb-2 border-b border-slate-200 dark:border-slate-800">
										<span class="font-mono text-[10px] sm:text-xs font-black text-slate-700 dark:text-slate-300 truncate">
											<span class="sm:hidden">K{colIdx + 1}</span>
											<span class="hidden sm:inline">Kolom {colIdx + 1}</span>
										</span>
										{#if isCurrentCol}
											{#if isReviewingEarlier}
												<span class="px-1.5 sm:px-2 py-0.5 rounded-full bg-amber-500 text-white text-[9px] sm:text-[10px] font-black shrink-0 whitespace-nowrap">
													Review
												</span>
											{:else}
												<span class="px-1.5 sm:px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[9px] sm:text-[10px] font-black shrink-0 whitespace-nowrap">
													Aktif
												</span>
											{/if}
										{:else if isLeftReviewCol}
											{#if isLocked}
												<span class="inline-flex items-center gap-0.5 px-1.5 sm:px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[9px] sm:text-[10px] font-bold shrink-0 whitespace-nowrap">
													<span class="material-symbols-outlined text-[10px] sm:text-[11px]">lock</span>
													<span class="hidden sm:inline">Terkunci</span>
												</span>
											{:else}
												<button
													type="button"
													onclick={() => handleReviewCol(colIdx)}
													class="px-1.5 sm:px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 hover:bg-amber-200 dark:hover:bg-amber-900/70 text-amber-800 dark:text-amber-300 text-[9px] sm:text-[10px] font-bold shrink-0 whitespace-nowrap cursor-pointer transition-colors"
												>
													Review
												</button>
											{/if}
										{:else if rel === 1}
											<span class="px-1.5 sm:px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[9px] sm:text-[10px] font-bold shrink-0 whitespace-nowrap">
												<span class="sm:hidden">Next</span>
												<span class="hidden sm:inline">Berikutnya</span>
											</span>
										{:else if rel < -1}
											{#if isLocked}
												<span class="inline-flex items-center gap-0.5 px-1.5 sm:px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[9px] sm:text-[10px] font-bold shrink-0 whitespace-nowrap">
													<span class="material-symbols-outlined text-[10px] sm:text-[11px]">lock</span>
													<span class="hidden sm:inline">Terkunci</span>
												</span>
											{:else}
												<span class="px-1.5 sm:px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[9px] sm:text-[10px] font-bold shrink-0 whitespace-nowrap">
													Selesai
												</span>
											{/if}
										{:else if rel > 1}
											<span class="px-1.5 sm:px-2 py-0.5 rounded-full bg-slate-200/60 dark:bg-slate-800/70 text-slate-500 dark:text-slate-500 text-[9px] sm:text-[10px] font-bold shrink-0 whitespace-nowrap">
												Antrean
											</span>
										{/if}
									</div>

									<div class="flex items-start justify-center gap-1.5 sm:gap-2.5 py-0.5">
										<!-- Lajur Kiri: Angka Soal -->
										<div class="kraepelin-digits">
											{#each col as digit, rIdx (rIdx)}
												{@const isTargetTop = isCurrentCol && !isLocked && rIdx === activeRow}
												{@const isTargetBottom = isCurrentCol && !isLocked && rIdx === activeRow + 1}
												{@const isTarget = isTargetTop || isTargetBottom}
												{@const digitTone = isTarget
													? `bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-black text-sm sm:text-base md:text-lg border-x border-rose-300 dark:border-rose-700/80 ${
															isTargetTop ? 'rounded-t-lg border-t' : 'rounded-b-lg border-b'
														}`
													: 'font-bold text-slate-800 dark:text-slate-200 rounded-md text-xs sm:text-sm md:text-base'}
												{#if isCurrentCol && !isLocked}
													<button
														type="button"
														onclick={() => handleSelectRow(colIdx, rIdx)}
														class="kraepelin-digit-row w-7 sm:w-9 flex items-center justify-center font-mono tabular-nums cursor-pointer transition-colors {digitTone} {!isTarget
															? 'hover:bg-indigo-100/70 dark:hover:bg-indigo-900/40'
															: ''}"
													>
														{digit}
													</button>
												{:else if isClickableReview}
													<button
														type="button"
														onclick={() => handleReviewCol(colIdx, rIdx)}
														class="kraepelin-digit-row w-7 sm:w-9 flex items-center justify-center font-mono tabular-nums cursor-pointer transition-colors {digitTone} hover:bg-amber-100/70 dark:hover:bg-amber-900/40"
													>
														{digit}
													</button>
												{:else}
													<div
														class="kraepelin-digit-row w-7 sm:w-9 flex items-center justify-center font-mono tabular-nums {digitTone}"
													>
														{digit}
													</div>
												{/if}
											{/each}
										</div>

										<!-- Lajur Kanan: Kotak Jawaban di Antara Pasangan Angka -->
										<div class="kraepelin-answers">
											{#each col.slice(0, -1) as _, rIdx (rIdx)}
												{@const isActivePair = isCurrentCol && !isLocked && rIdx === activeRow}
												{@const ansVal = answers[`${colIdx}-${rIdx}`]}
												<div class="kraepelin-answer-row relative flex items-center justify-center">
													{#if isActivePair}
														<span
															aria-hidden="true"
															class="pointer-events-none absolute -left-1.5 sm:-left-2.5 top-1/2 -translate-y-1/2 w-1.5 sm:w-2.5 h-0.5 bg-rose-400 dark:bg-rose-500"
														></span>
													{/if}
													{#if isCurrentCol && !isLocked}
														<button
															type="button"
															data-kraepelin-cell="{colIdx}-{rIdx}"
															aria-label="Jawaban penjumlahan {col[rIdx + 1]} tambah {col[rIdx]}"
															aria-current={isActivePair ? 'step' : undefined}
															onclick={() => handleSelectRow(colIdx, rIdx)}
															class="w-7 h-5.5 sm:w-8 sm:h-6 flex items-center justify-center font-mono text-xs sm:text-sm tabular-nums rounded-md cursor-pointer transition-all {isActivePair
																? 'border-2 border-rose-500 dark:border-rose-400 bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 font-black shadow-sm ring-2 ring-rose-500/20'
																: ansVal !== undefined
																	? 'border border-amber-300/90 dark:border-amber-700/70 bg-amber-500/15 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 font-black hover:border-amber-400'
																	: 'border border-transparent hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800/60'}"
														>
															{#if ansVal !== undefined}
																{ansVal}
															{:else if isActivePair}
																<span
																	aria-hidden="true"
																	class="w-2.5 h-0.5 rounded-full bg-rose-400/90 dark:bg-rose-400 animate-pulse mt-2"
																></span>
															{/if}
														</button>
													{:else if isClickableReview}
														<button
															type="button"
															aria-label="Tinjau jawaban penjumlahan {col[rIdx + 1]} tambah {col[rIdx]}"
															onclick={() => handleReviewCol(colIdx, rIdx)}
															class="w-7 h-5.5 sm:w-8 sm:h-6 flex items-center justify-center font-mono text-xs sm:text-sm tabular-nums rounded-md cursor-pointer transition-colors {ansVal !== undefined
																? 'border border-amber-300/90 dark:border-amber-700/70 bg-amber-500/15 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 font-black hover:bg-amber-500/25'
																: 'border border-transparent hover:border-amber-300/70 hover:bg-amber-100/70 dark:hover:bg-amber-900/40'}"
														>
															{#if ansVal !== undefined}
																{ansVal}
															{/if}
														</button>
													{:else}
														<div
															class="w-7 h-5.5 sm:w-8 sm:h-6 flex items-center justify-center font-mono text-xs sm:text-sm tabular-nums rounded-md {ansVal !== undefined
																? 'border border-amber-300/90 dark:border-amber-700/70 bg-amber-500/15 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 font-black'
																: ''}"
														>
															{#if ansVal !== undefined}
																{ansVal}
															{/if}
														</div>
													{/if}
												</div>
											{/each}
										</div>
									</div>
								{/if}
							</div>
						{/each}

						<!-- 1 trailing placeholder so Column 50 ends centered in slot 2: [Review/Terkunci K49] - [Aktif K50] - [Akhir Tes] -->
						<div
							aria-hidden="true"
							class="kraepelin-col rounded-xl sm:rounded-2xl border border-dashed border-slate-200/80 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-950/20 p-2 sm:p-3.5 flex flex-col items-center justify-center text-center select-none pointer-events-none"
						>
							<span class="material-symbols-outlined text-xl sm:text-2xl text-slate-300 dark:text-slate-700 mb-1">
								flag
							</span>
							<p class="text-[10px] sm:text-[11px] font-bold text-slate-400 dark:text-slate-600">
								Akhir Tes
							</p>
						</div>
					</div>
				</div>
			</section>

			<!-- Tactile Number Keypad -->
			{#if showNumpad}
				<section
					aria-label="Number keypad"
					class="sticky bottom-2 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-3 sm:p-4 md:p-5 shadow-lg flex flex-wrap items-center justify-center gap-2 sm:gap-2.5"
				>
					<div class="w-full sm:w-auto grid grid-cols-5 sm:grid-cols-10 gap-1.5 sm:gap-2">
						{#each ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] as d}
							<button
								type="button"
								onclick={() => submitDigit(d)}
								class="w-full sm:w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 font-mono text-base font-black text-slate-900 dark:text-white transition-all cursor-pointer active:scale-95"
							>
								{d}
							</button>
						{/each}
					</div>

					<div class="w-full sm:w-auto flex flex-wrap items-center justify-center gap-2">
						<button
							type="button"
							onclick={handleBackspace}
							class="flex-1 sm:flex-none justify-center h-10 sm:h-11 px-3 sm:px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:border-rose-400 text-slate-700 dark:text-slate-200 text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
						>
							<span class="material-symbols-outlined text-base">backspace</span>
							<span>Hapus</span>
						</button>

						{#if prevUnlockedCol !== null}
							<button
								type="button"
								onclick={handleReviewPrevCol}
								class="flex-1 sm:flex-none justify-center h-10 sm:h-11 px-3 sm:px-4 rounded-xl border border-amber-300 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
							>
								<span class="material-symbols-outlined text-base">arrow_back</span>
								<span>Review Kolom {prevUnlockedCol + 1}</span>
							</button>
						{:else if activeColIndex > 0}
							<button
								type="button"
								disabled
								class="flex-1 sm:flex-none justify-center h-10 sm:h-11 px-3 sm:px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900 text-slate-400 dark:text-slate-600 text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 cursor-not-allowed whitespace-nowrap"
							>
								<span class="material-symbols-outlined text-base">lock</span>
								<span>Kolom Terkunci</span>
							</button>
						{/if}

						<button
							type="button"
							onclick={handleNextCol}
							class="flex-1 sm:flex-none justify-center h-10 sm:h-11 px-3 sm:px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm whitespace-nowrap"
						>
							<span>Kolom Berikutnya</span>
							<span class="material-symbols-outlined text-base">arrow_forward</span>
						</button>
					</div>
				</section>
			{/if}
		</main>
	{:else}
		<TestHeader title="Performance" exitHref="/" exitLabel="Dashboard" />
		<TestCompletionCard
			testTitle="Tes Performance"
			message="Seluruh jawaban Anda telah berhasil dikirim dan tersimpan dengan aman di sistem BCS Assessment PT Buana Centra Swakarsa untuk proses scoring kecepatan dan ketelitian."
			isSubmitting={isSubmittingResult}
			{submitError}
			onRetrySubmit={() => void submitCompletedResult()}
		/>
	{/if}
</div>

<style>
	.kraepelin-viewport {
		--visible-cols: 3;
		--col-gap: 0.375rem;
		--cell-h: 1.625rem;
		overflow-x: clip;
		overflow-y: visible;
	}

	@media (min-width: 640px) {
		.kraepelin-viewport {
			--visible-cols: 3;
			--col-gap: 0.75rem;
			--cell-h: 1.75rem;
		}
	}

	@media (min-width: 768px) {
		.kraepelin-viewport {
			--visible-cols: 3;
			--col-gap: 1.25rem;
		}
	}

	.kraepelin-digits {
		display: flex;
		flex-direction: column;
	}

	.kraepelin-digit-row {
		box-sizing: border-box;
		height: var(--cell-h);
	}

	.kraepelin-answers {
		display: flex;
		flex-direction: column;
		padding-block: calc(var(--cell-h) / 2);
	}

	.kraepelin-answer-row {
		box-sizing: border-box;
		height: var(--cell-h);
	}

	.kraepelin-track {
		display: flex;
		width: 100%;
		gap: var(--col-gap);
		transform: translate3d(
			calc(-1 * var(--active-col) * ((100% + var(--col-gap)) / var(--visible-cols))),
			0,
			0
		);
		transition: transform 380ms cubic-bezier(0.22, 1, 0.36, 1);
		will-change: transform;
	}

	.kraepelin-col {
		flex: 0 0 calc((100% - (var(--visible-cols) - 1) * var(--col-gap)) / var(--visible-cols));
		min-width: 0;
	}

	@media (prefers-reduced-motion: reduce) {
		.kraepelin-track,
		.kraepelin-col {
			transition-duration: 0.01ms !important;
		}
	}
</style>

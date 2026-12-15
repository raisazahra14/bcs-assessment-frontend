<script lang="ts">
	import CfitStimulusView from '$lib/components/CfitStimulusView.svelte';
	import type { CfitPracticeItemDto, CfitSubtestConfig } from '$lib/types/assessment';

	interface Props {
		subtest: CfitSubtestConfig;
		practice: CfitPracticeItemDto;
		selectedKeys: string[];
		onPick: (key: string) => void;
	}

	let { subtest, practice, selectedKeys, onPick }: Props = $props();

	const isComplete = $derived(selectedKeys.length >= subtest.multiPick);
	const isCorrect = $derived.by(() => {
		if (!isComplete) return false;
		const picked = [...selectedKeys].sort();
		const expected = [...practice.correctKeys].sort();
		return picked.length === expected.length && picked.every((k, i) => k === expected[i]);
	});
	const correctLabel = $derived(practice.correctKeys.join(' & '));
</script>

<article
	class="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4"
>
	<header class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex flex-wrap items-center gap-2">
			<span
				class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-black tracking-wide bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/70"
			>
				{practice.title}
			</span>
			<span class="text-xs font-semibold text-slate-500 dark:text-slate-400">
				{subtest.multiPick === 2
					? `Pilih tepat 2 jawaban (${selectedKeys.length}/2)`
					: 'Pilih 1 jawaban untuk melihat pembahasan'}
			</span>
		</div>

		{#if isComplete}
			<span
				class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black border {isCorrect
					? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70'
					: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70'}"
			>
				<span class="material-symbols-outlined text-sm fill">
					{isCorrect ? 'check_circle' : 'cancel'}
				</span>
				<span>{isCorrect ? 'Benar' : 'Kurang Tepat'}</span>
			</span>
		{:else if selectedKeys.length > 0}
			<span
				class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60"
			>
				Pilih 1 lagi
			</span>
		{:else}
			<span
				class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
			>
				Belum Dijawab
			</span>
		{/if}
	</header>

	<div
		class="rounded-2xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3 sm:p-4 flex items-center justify-center overflow-x-auto"
	>
		<CfitStimulusView
			stimulus={practice.stimulus}
			optionsMedia={practice.optionsMedia}
			layout={practice.layout}
			promptLabel={practice.promptLabel}
			optionKeys={subtest.optionKeys}
			variant="exam"
			selectedKeys={selectedKeys}
			highlightedKeys={isComplete ? practice.correctKeys : []}
		/>
	</div>

	<div
		class="grid {subtest.optionKeys.length === 6 ? 'grid-cols-6' : 'grid-cols-5'} gap-1.5 sm:gap-2.5"
	>
		{#each subtest.optionKeys as optKey}
			{@const isSel = selectedKeys.includes(optKey)}
			{@const isRightOpt = practice.correctKeys.includes(optKey)}
			<button
				type="button"
				aria-pressed={isSel}
				onclick={() => onPick(optKey)}
				class="h-11 sm:h-12 rounded-xl sm:rounded-2xl border font-mono text-xs sm:text-sm font-black transition-all cursor-pointer {!isComplete
					? isSel
						? 'bg-indigo-600 text-white border-indigo-600 shadow-md ring-2 ring-indigo-500/30'
						: 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
					: isRightOpt && isSel
						? 'bg-emerald-600 text-white border-emerald-600 shadow-md ring-2 ring-emerald-500/30'
						: isRightOpt
							? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-400 dark:border-emerald-600 ring-2 ring-emerald-500/20'
							: isSel
								? 'bg-rose-500 text-white border-rose-500 shadow-sm ring-2 ring-rose-500/25'
								: 'bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-indigo-400'}"
			>
				{optKey}
			</button>
		{/each}
	</div>

	{#if isComplete}
		<div
			class="rounded-2xl px-4 py-3.5 border flex items-start gap-2.5 text-xs leading-relaxed {isCorrect
				? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-200'
				: 'bg-amber-50/90 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/60 text-amber-950 dark:text-amber-200'}"
		>
			<span
				class="material-symbols-outlined text-lg mt-0.5 shrink-0 fill {isCorrect
					? 'text-emerald-600 dark:text-emerald-400'
					: 'text-amber-600 dark:text-amber-400'}"
			>
				{isCorrect ? 'check_circle' : 'lightbulb'}
			</span>
			<div class="space-y-1">
				<p class="font-black">
					{isCorrect ? 'Jawaban Anda Benar!' : 'Jawaban Kurang Tepat.'}
					<span class="ml-1 inline-flex items-center px-2 py-0.5 rounded-lg bg-emerald-600 text-white font-mono text-[11px]">
						Jawaban Benar: {correctLabel}
					</span>
				</p>
				<p class="font-medium opacity-90">{practice.explanation}</p>
			</div>
		</div>
	{/if}
</article>

<script lang="ts">
	import VisualStimulus from '$lib/components/VisualStimulus.svelte';
	import type { TiuPracticeItemDto } from '$lib/types/assessment';

	interface Props {
		practice: TiuPracticeItemDto;
		selectedKey?: 'A' | 'B' | 'C' | 'D' | 'E';
		onPick: (key: 'A' | 'B' | 'C' | 'D' | 'E') => void;
	}

	let { practice, selectedKey, onPick }: Props = $props();

	const isAnswered = $derived(Boolean(selectedKey));
	const isCorrect = $derived(selectedKey === practice.correctKey);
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
				Pilih 1 gambar yang tepat untuk melihat pembahasan
			</span>
		</div>

		{#if isAnswered}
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
		{:else}
			<span
				class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
			>
				Belum Dijawab
			</span>
		{/if}
	</header>

	<div
		class="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-2.5 sm:p-4 select-none"
	>
		<div class="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 items-center">
			{#each practice.stimuli as stim, sIdx}
				{@const isTarget = sIdx === practice.questionIndex}
				<div class="flex flex-col items-center gap-1">
					<div
						class="w-full rounded-xl sm:rounded-2xl border-2 p-2 flex items-center justify-center [&_svg]:h-16 sm:[&_svg]:h-20 {isTarget
							? 'border-dashed border-amber-500 bg-amber-50/70 dark:bg-amber-950/30'
							: 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'}"
					>
						<VisualStimulus media={stim} imgClass="w-full h-16 sm:h-20 object-contain select-none" />
					</div>
					<span class="font-mono text-[11px] font-black text-slate-600 dark:text-slate-300">
						({sIdx + 1})
					</span>
				</div>
			{/each}
		</div>
	</div>

	<div class="space-y-2.5 select-none">
		<div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 sm:gap-3" role="radiogroup" aria-label="Pilihan gambar {practice.title}">
			{#each practice.options as opt}
				{@const isSel = selectedKey === opt.key}
				{@const isRightOpt = opt.key === practice.correctKey}
				<button
					type="button"
					role="radio"
					aria-checked={isSel}
					onclick={() => onPick(opt.key)}
					class="flex flex-col items-center gap-1.5 sm:gap-2 rounded-xl sm:rounded-2xl border p-2 sm:p-3 [&_svg]:h-16 sm:[&_svg]:h-20 transition-all cursor-pointer {!isAnswered
						? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-400'
						: isRightOpt
							? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/45 ring-2 ring-emerald-500/25 shadow-sm'
							: isSel
								? 'border-rose-500 bg-rose-50/80 dark:bg-rose-950/40 ring-2 ring-rose-500/25 shadow-sm'
								: 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-400 opacity-75 hover:opacity-100'}"
				>
					<VisualStimulus media={opt.media} imgClass="w-full h-16 sm:h-20 object-contain select-none" />
					<span
						class="px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-[11px] font-black {!isAnswered
							? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
							: isRightOpt
								? 'bg-emerald-600 text-white'
								: isSel
									? 'bg-rose-500 text-white'
									: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'}"
					>
						Pilihan {opt.key}
					</span>
				</button>
			{/each}
		</div>
	</div>

	{#if isAnswered}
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
						Jawaban Benar: {practice.correctKey}
					</span>
				</p>
				<p class="font-medium opacity-90">{practice.explanation}</p>
			</div>
		</div>
	{/if}
</article>

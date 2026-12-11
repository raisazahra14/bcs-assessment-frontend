<script lang="ts">
	import CfitStimulusView from '$lib/components/CfitStimulusView.svelte';
	import type { CfitExampleDto, CfitSubtestConfig } from '$lib/types/assessment';

	interface Props {
		subtest: CfitSubtestConfig;
		example?: CfitExampleDto;
	}

	let { subtest, example }: Props = $props();

	const correctKeys = $derived(example?.correctKeys ?? []);
	const isMultiPick = $derived(subtest.multiPick === 2);
</script>

<article
	class="flex flex-col h-full bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-sm gap-3.5"
>
	<header class="space-y-2">
		<div class="flex flex-wrap items-center gap-2">
			<span
				class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-black tracking-wide bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/70"
			>
				{subtest.name}
			</span>
			<span
				class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border {isMultiPick
					? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
					: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'}"
			>
				{subtest.badge}
			</span>
		</div>

		<h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white tracking-tight">
			{subtest.guideTitle}
		</h3>
		<p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
			{subtest.guideBody}
		</p>
	</header>

	{#if example}
		<div
			class="rounded-2xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3 sm:p-4 flex-1 flex flex-col justify-between gap-3.5"
		>
			<div class="my-auto">
				<CfitStimulusView
					stimulus={example.stimulus}
					optionsMedia={example.optionsMedia}
					layout={example.layout}
					promptLabel={example.promptLabel}
					optionKeys={subtest.optionKeys}
					variant="guide"
					highlightedKeys={correctKeys}
				/>
			</div>

			<p
				class="mt-auto text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-xl px-3 py-1.5 inline-flex items-start gap-1.5 leading-snug"
			>
				<span class="material-symbols-outlined text-sm mt-0.5 shrink-0">lightbulb</span>
				<span>{example.answerHint}</span>
			</p>
		</div>
	{/if}
</article>

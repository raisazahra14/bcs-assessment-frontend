<script lang="ts">
	import VisualStimulus from '$lib/components/VisualStimulus.svelte';
	import type { CfitStimulusLayout, VisualMedia } from '$lib/types/assessment';

	interface Props {
		stimulus: VisualMedia;
		optionsMedia?: VisualMedia;
		layout?: CfitStimulusLayout;
		promptLabel?: string;
		optionKeys: string[];
		variant?: 'guide' | 'exam';
		highlightedKeys?: string[];
		selectedKeys?: string[];
		protectMedia?: boolean;
	}

	let {
		stimulus,
		optionsMedia,
		layout,
		promptLabel,
		optionKeys,
		variant = 'exam',
		highlightedKeys = [],
		selectedKeys = [],
		protectMedia = false
	}: Props = $props();

	function isSvgMedia(media?: VisualMedia): boolean {
		return Boolean(media?.svg || (media?.imageUrl && /\.svg(?:$|\?)/i.test(media.imageUrl)));
	}

	function plateClass(media?: VisualMedia, extra = ''): string {
		if (isSvgMedia(media)) {
			return extra;
		}
		return `bg-white rounded-xl border border-slate-200/90 dark:border-slate-700/80 p-2 sm:p-2.5 shadow-2xs ${extra}`.trim();
	}

	function labelRowPadClass(media?: VisualMedia): string {
		return isSvgMedia(media) ? '' : 'px-2 sm:px-2.5';
	}

	const isExam = $derived(variant === 'exam');
	const optionRangeLabel = $derived(
		optionKeys.length > 0 ? `${optionKeys[0]}–${optionKeys[optionKeys.length - 1]}` : ''
	);
	const isTopologySvg = $derived(isSvgMedia(stimulus) || isSvgMedia(optionsMedia));
	const topologyColsClass = $derived(
		isTopologySvg ? 'grid-cols-[1fr_auto_5fr]' : 'grid-cols-[16fr_auto_84fr]'
	);
	const seriesPromptImgClass = $derived(
		`${isExam ? 'w-full max-w-[440px]' : 'w-full max-w-[320px]'} h-auto object-contain mx-auto block select-none`
	);
	const matrixPromptImgClass = $derived(
		`${isExam ? 'w-44 sm:w-52' : 'w-28 sm:w-32'} h-auto object-contain block select-none`
	);
	const fullWidthImgClass = 'w-full h-auto object-contain block select-none';
</script>

{#snippet optionLabelRow(keys: string[])}
	<div
		class="grid {keys.length === 6 ? 'grid-cols-6' : 'grid-cols-5'} gap-1 pt-2"
		aria-label="Label pilihan jawaban"
	>
		{#each keys as key (key)}
			{@const isHighlighted = highlightedKeys.includes(key)}
			{@const isSelected = selectedKeys.includes(key)}
			<div class="flex justify-center">
				<span
					class="inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-lg font-mono text-xs transition-colors {isHighlighted
						? 'font-black bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-700/70'
						: isSelected
							? 'font-black bg-indigo-600 text-white border border-indigo-600 shadow-xs'
							: 'font-bold text-slate-600 dark:text-slate-400'}"
				>
					{key}
				</span>
			</div>
		{/each}
	</div>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	oncontextmenu={(e) => {
		if (protectMedia) e.preventDefault();
	}}
	class="{isExam ? 'w-full max-w-2xl mx-auto' : 'w-full'} {protectMedia ? 'select-none' : ''}"
>
	{#if layout === 'series' && optionsMedia}
		<div class="space-y-3">
			<div class="space-y-1.5">
				<p class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
					{promptLabel ?? 'DERET GAMBAR'}
				</p>
				<div class={plateClass(stimulus)}>
					<VisualStimulus media={stimulus} imgClass={seriesPromptImgClass} />
				</div>
			</div>

			<div class="border-t border-slate-200/80 dark:border-slate-800"></div>

			<div class="space-y-1.5">
				<p class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
					PILIHAN JAWABAN ({optionRangeLabel || 'A–F'})
				</p>
				<div>
					<div class={plateClass(optionsMedia)}>
						<VisualStimulus
							media={optionsMedia}
							imgClass={fullWidthImgClass}
						/>
					</div>
					<div class={labelRowPadClass(optionsMedia)}>
						{@render optionLabelRow(optionKeys)}
					</div>
				</div>
			</div>
		</div>
	{:else if layout === 'classification'}
		<div class="space-y-2">
			<p class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
				{promptLabel ?? 'PILIH 2 GAMBAR BERBEDA'} ({optionRangeLabel || 'A–E'})
			</p>
			<div>
				<div class={plateClass(stimulus)}>
					<VisualStimulus
						media={stimulus}
						imgClass={fullWidthImgClass}
					/>
				</div>
				<div class={labelRowPadClass(stimulus)}>
					{@render optionLabelRow(optionKeys)}
				</div>
			</div>
		</div>
	{:else if layout === 'matrix' && optionsMedia}
		<div class="space-y-3">
			<div class="space-y-1.5">
				<p class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
					{promptLabel ?? 'MATRIKS POLA 2×2'}
				</p>
				<div class={plateClass(stimulus, 'w-fit mx-auto')}>
					<VisualStimulus media={stimulus} imgClass={matrixPromptImgClass} />
				</div>
			</div>

			<div class="border-t border-slate-200/80 dark:border-slate-800"></div>

			<div class="space-y-1.5">
				<p class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
					PILIHAN JAWABAN ({optionRangeLabel || 'A–F'})
				</p>
				<div>
					<div class={plateClass(optionsMedia)}>
						<VisualStimulus
							media={optionsMedia}
							imgClass={fullWidthImgClass}
						/>
					</div>
					<div class={labelRowPadClass(optionsMedia)}>
						{@render optionLabelRow(optionKeys)}
					</div>
				</div>
			</div>
		</div>
	{:else if layout === 'topology' && optionsMedia}
		<div class="space-y-2 overflow-x-auto">
			<p class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
				ACUAN &amp; PILIHAN JAWABAN ({optionRangeLabel || 'A–E'})
			</p>
			<div class="min-w-[330px]">
				<div class={plateClass(stimulus, `grid ${topologyColsClass} items-center gap-2 sm:gap-3`)}>
					<VisualStimulus
						media={stimulus}
						imgClass={fullWidthImgClass}
					/>
					<div class="w-px self-stretch {isTopologySvg ? 'bg-slate-200 dark:bg-slate-700' : 'bg-slate-200'}"></div>
					<VisualStimulus
						media={optionsMedia}
						imgClass={fullWidthImgClass}
					/>
				</div>

				<div class="grid {topologyColsClass} items-center gap-2 sm:gap-3 {labelRowPadClass(stimulus)} pt-2">
					<div class="flex justify-center">
						<span class="inline-flex items-center justify-center px-1.5 h-6 rounded-lg font-mono text-[10px] font-extrabold tracking-wide bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70">
							{promptLabel ?? 'ACUAN'}
						</span>
					</div>
					<div class="w-px"></div>
					{@render optionLabelRow(optionKeys)}
				</div>
			</div>
		</div>
	{:else}
		<VisualStimulus media={stimulus} />
	{/if}
</div>

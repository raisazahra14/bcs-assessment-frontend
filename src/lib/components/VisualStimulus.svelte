<script lang="ts">
	import SafeSvg from '$lib/components/SafeSvg.svelte';
	import type { VisualMedia } from '$lib/types/assessment';

	interface Props {
		media: VisualMedia;
		imgClass?: string;
	}

	let { media, imgClass = 'w-full h-auto max-h-64 object-contain mx-auto' }: Props = $props();
	let imgFailed = $state(false);

	$effect(() => {
		const _url = media.imageUrl;
		imgFailed = false;
	});
</script>

{#if media.imageUrl && !imgFailed}
	<img
		src={media.imageUrl}
		alt={media.alt ?? 'Stimulus visual soal'}
		loading="lazy"
		decoding="async"
		draggable="false"
		onerror={() => (imgFailed = true)}
		class={imgClass}
	/>
{:else if media.svg}
	<SafeSvg svg={media.svg} />
{:else}
	<div class="flex flex-col items-center justify-center gap-1.5 py-6 px-4 text-center text-slate-500 dark:text-slate-400">
		<span class="material-symbols-outlined text-2xl">broken_image</span>
		<span class="text-[11px] font-semibold">Gambar soal gagal dimuat</span>
	</div>
{/if}

<script lang="ts">
	import { parseSafeSvg, type SafeSvgElement } from '$lib/utils/svgSanitizer';

	interface Props {
		svg: string;
	}

	let { svg }: Props = $props();
	const parsed = $derived(parseSafeSvg(svg));
</script>

{#snippet renderNode(node: SafeSvgElement)}
	{#if node.tag === 'g'}
		<g {...node.attrs}>
			{#each node.children as child}
				{@render renderNode(child)}
			{/each}
		</g>
	{:else if node.tag === 'rect'}
		<rect {...node.attrs} />
	{:else if node.tag === 'circle'}
		<circle {...node.attrs} />
	{:else if node.tag === 'ellipse'}
		<ellipse {...node.attrs} />
	{:else if node.tag === 'line'}
		<line {...node.attrs} />
	{:else if node.tag === 'polyline'}
		<polyline {...node.attrs} />
	{:else if node.tag === 'polygon'}
		<polygon {...node.attrs} />
	{:else if node.tag === 'path'}
		<path {...node.attrs} />
	{:else if node.tag === 'text'}
		<text {...node.attrs}>{node.text}{#each node.children as child}{@render renderNode(child)}{/each}</text>
	{:else if node.tag === 'tspan'}
		<tspan {...node.attrs}>{node.text}</tspan>
	{/if}
{/snippet}

{#if parsed}
	<svg {...parsed.attrs}>
		{#each parsed.children as child}
			{@render renderNode(child)}
		{/each}
	</svg>
{/if}

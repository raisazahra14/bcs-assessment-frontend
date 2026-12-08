/**
 * Strict allowlist SVG tokenizer & sanitizer for CFIT / TIU visual stimuli.
 * Works identically in Node (SSR) and browser without `{@html}` injection.
 */

export type SafeSvgTag =
	| 'svg'
	| 'g'
	| 'rect'
	| 'circle'
	| 'ellipse'
	| 'line'
	| 'polyline'
	| 'polygon'
	| 'path'
	| 'text'
	| 'tspan';

export interface SafeSvgElement {
	tag: SafeSvgTag;
	attrs: Record<string, string>;
	children: SafeSvgElement[];
	text: string;
}

const ALLOWED_TAGS = new Set<SafeSvgTag>([
	'svg',
	'g',
	'rect',
	'circle',
	'ellipse',
	'line',
	'polyline',
	'polygon',
	'path',
	'text',
	'tspan'
]);

const DANGEROUS_CONTAINER_TAGS = new Set([
	'script',
	'style',
	'foreignobject',
	'iframe',
	'object',
	'embed',
	'noscript'
]);

const ATTRIBUTE_CANONICAL_NAMES: Record<string, string> = {
	viewbox: 'viewBox',
	class: 'class',
	'aria-hidden': 'aria-hidden',
	x: 'x',
	y: 'y',
	width: 'width',
	height: 'height',
	rx: 'rx',
	ry: 'ry',
	cx: 'cx',
	cy: 'cy',
	r: 'r',
	x1: 'x1',
	y1: 'y1',
	x2: 'x2',
	y2: 'y2',
	points: 'points',
	d: 'd',
	fill: 'fill',
	stroke: 'stroke',
	'stroke-width': 'stroke-width',
	'stroke-linecap': 'stroke-linecap',
	'stroke-linejoin': 'stroke-linejoin',
	'stroke-dasharray': 'stroke-dasharray',
	'stroke-opacity': 'stroke-opacity',
	opacity: 'opacity',
	transform: 'transform',
	'text-anchor': 'text-anchor',
	'font-family': 'font-family',
	'font-weight': 'font-weight',
	'font-size': 'font-size'
};

function decodeEntities(input: string): string {
	return input
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;|&apos;/g, "'")
		.replace(/&amp;/g, '&');
}

function isUnsafeAttrValue(value: string): boolean {
	const normalized = value.replace(/[\s\u0000-\u001f]+/g, '').toLowerCase();
	return (
		normalized.includes('javascript:') ||
		normalized.includes('vbscript:') ||
		normalized.includes('data:') ||
		normalized.includes('expression(')
	);
}

function parseSafeAttributes(rawAttrs: string): Record<string, string> {
	const attrs: Record<string, string> = {};
	const attrRegex = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
	let match: RegExpExecArray | null;

	while ((match = attrRegex.exec(rawAttrs)) !== null) {
		const rawName = match[1].toLowerCase();
		if (rawName.startsWith('on')) continue;

		const canonicalName = ATTRIBUTE_CANONICAL_NAMES[rawName];
		if (!canonicalName) continue;

		const value = decodeEntities(match[2] ?? match[3] ?? '');
		if (isUnsafeAttrValue(value)) continue;

		attrs[canonicalName] = value;
	}

	return attrs;
}

/**
 * Parses a raw SVG string into a sanitized AST rooted at `<svg>`,
 * returning `null` if no valid `<svg>` root element is present.
 */
export function parseSafeSvg(raw: string): SafeSvgElement | null {
	if (!raw || typeof raw !== 'string') return null;

	let root: SafeSvgElement | null = null;
	const stack: SafeSvgElement[] = [];
	let blockedTagDepth = 0;
	let blockedTagName: string | null = null;

	const tokenRegex = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>|([^<]+)/g;
	let token: RegExpExecArray | null;

	while ((token = tokenRegex.exec(raw)) !== null) {
		const [, isClosing, rawTagName, rawAttrs, isSelfClosing, textChunk] = token;

		if (textChunk !== undefined) {
			if (blockedTagDepth > 0 || stack.length === 0) continue;
			const parent = stack[stack.length - 1];
			if (parent.tag === 'text' || parent.tag === 'tspan') {
				parent.text += decodeEntities(textChunk);
			}
			continue;
		}

		if (!rawTagName) continue;
		const tagLower = rawTagName.toLowerCase();

		if (blockedTagDepth > 0) {
			if (tagLower === blockedTagName) {
				if (isClosing) {
					blockedTagDepth -= 1;
					if (blockedTagDepth === 0) blockedTagName = null;
				} else if (!isSelfClosing) {
					blockedTagDepth += 1;
				}
			}
			continue;
		}

		if (!isClosing && DANGEROUS_CONTAINER_TAGS.has(tagLower)) {
			if (!isSelfClosing) {
				blockedTagDepth = 1;
				blockedTagName = tagLower;
			}
			continue;
		}

		if (!ALLOWED_TAGS.has(tagLower as SafeSvgTag)) {
			continue;
		}

		const tag = tagLower as SafeSvgTag;

		if (isClosing) {
			for (let i = stack.length - 1; i >= 0; i--) {
				if (stack[i].tag === tag) {
					stack.length = i;
					break;
				}
			}
			continue;
		}

		const element: SafeSvgElement = {
			tag,
			attrs: parseSafeAttributes(rawAttrs ?? ''),
			children: [],
			text: ''
		};

		if (stack.length === 0) {
			if (tag !== 'svg') continue;
			root = element;
			if (!isSelfClosing) {
				stack.push(element);
			}
			continue;
		}

		stack[stack.length - 1].children.push(element);
		if (!isSelfClosing) {
			stack.push(element);
		}
	}

	return root;
}

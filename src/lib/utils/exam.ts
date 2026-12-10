/**
 * Shared client-side utilities for exam autosave, wall-clock timers, and unload protection.
 */

/**
 * Safely reads and parses a JSON object from `sessionStorage`.
 */
export function readExamAutosave<T extends Record<string, unknown>>(
	storageKey: string
): Partial<T> | null {
	if (typeof sessionStorage === 'undefined') return null;
	try {
		const raw = sessionStorage.getItem(storageKey);
		if (!raw) return null;
		const parsed: unknown = JSON.parse(raw);
		if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
			return null;
		}
		return parsed as Partial<T>;
	} catch {
		return null;
	}
}

/**
 * Safely serializes an autosave payload into `sessionStorage`.
 */
export function writeExamAutosave<T extends Record<string, unknown>>(
	storageKey: string,
	payload: T
): void {
	if (typeof sessionStorage === 'undefined') return;
	try {
		sessionStorage.setItem(storageKey, JSON.stringify(payload));
	} catch {
		// Ignore storage quota or private-mode access errors
	}
}

/**
 * Parses an ISO-8601 timestamp string into epoch milliseconds, returning `null` if invalid.
 */
export function parseIsoTimestamp(iso?: string | null): number | null {
	if (!iso || typeof iso !== 'string') return null;
	const ms = Date.parse(iso);
	return Number.isFinite(ms) ? ms : null;
}

/**
 * Computes `serverNow - clientNow` in milliseconds for clock-skew compensation.
 */
export function computeClockOffsetMs(
	serverNowIso?: string | null,
	clientNow = Date.now()
): number | null {
	const serverMs = parseIsoTimestamp(serverNowIso);
	if (serverMs === null) return null;
	return serverMs - clientNow;
}

/**
 * Returns the current timestamp adjusted by the known server clock offset.
 */
export function getSyncedNow(clockOffsetMs = 0, clientNow = Date.now()): number {
	return clientNow + clockOffsetMs;
}

/**
 * Computes an absolute wall-clock deadline (epoch ms) from a duration in seconds.
 */
export function createDeadlineTimestamp(durationSeconds: number, now = Date.now()): number {
	return now + Math.max(0, durationSeconds) * 1000;
}

/**
 * Resolves the authoritative exam deadline in epoch ms.
 * Server-issued `expiresAt` always takes precedence over local/client deadlines.
 */
export function resolveAuthoritativeDeadline(options: {
	expiresAt?: string | null;
	durationSeconds: number;
	clockOffsetMs?: number;
	existingDeadline?: number | null;
	clientNow?: number;
}): number {
	const serverExpires = parseIsoTimestamp(options.expiresAt);
	if (serverExpires !== null) {
		return serverExpires;
	}
	if (
		typeof options.existingDeadline === 'number' &&
		Number.isFinite(options.existingDeadline)
	) {
		return options.existingDeadline;
	}
	const now = getSyncedNow(options.clockOffsetMs ?? 0, options.clientNow ?? Date.now());
	return createDeadlineTimestamp(options.durationSeconds, now);
}

/**
 * Computes remaining whole seconds (rounded up) until `endsAt`, clamped to zero.
 */
export function computeRemainingSeconds(endsAt: number, now = Date.now()): number {
	return Math.max(0, Math.ceil((endsAt - now) / 1000));
}

/**
 * Starts a drift-resistant wall-clock interval that ticks immediately and periodically
 * until the deadline expires. Returns a cleanup function.
 */
export function startWallClockTicker(
	getDeadline: () => number | null,
	onTick: (remainingSeconds: number) => void,
	onExpire: () => void,
	intervalMs = 250,
	getNow: () => number = Date.now
): () => void {
	let expired = false;

	function tick() {
		if (expired) return;
		const deadline = getDeadline();
		if (deadline === null) return;
		const remaining = computeRemainingSeconds(deadline, getNow());
		onTick(remaining);
		if (remaining <= 0) {
			expired = true;
			onExpire();
		}
	}

	tick();
	const id = setInterval(tick, intervalMs);
	return () => clearInterval(id);
}

/**
 * Attaches a `beforeunload` confirmation prompt while `isActive()` returns true.
 * Returns a cleanup function that removes the listener.
 */
export function attachBeforeUnloadGuard(isActive: () => boolean): () => void {
	if (typeof window === 'undefined') return () => {};

	function onBeforeUnload(event: BeforeUnloadEvent) {
		if (!isActive()) return;
		event.preventDefault();
		event.returnValue = '';
	}

	window.addEventListener('beforeunload', onBeforeUnload);
	return () => window.removeEventListener('beforeunload', onBeforeUnload);
}

/**
 * Generates an account- and participant-type-scoped `sessionStorage` key
 * so autosave drafts never leak across accounts in the same browser.
 */
export function getScopedAutosaveKey(
	baseKey: string,
	participantType: string,
	username: string
): string {
	const safeType = participantType.trim().toLowerCase() || 'default';
	const safeUser = username.trim().toLowerCase() || 'guest';
	return `${baseKey}:${safeType}:${safeUser}`;
}

/**
 * Removes a single autosave entry from `sessionStorage`.
 */
export function removeExamAutosave(storageKey: string): void {
	if (typeof sessionStorage === 'undefined') return;
	try {
		sessionStorage.removeItem(storageKey);
	} catch {
		// Ignore storage access errors
	}
}

/**
 * Removes all `bcs_*_autosave` entries (both legacy and scoped) from `sessionStorage`.
 */
export function clearAllExamAutosaves(): void {
	if (typeof sessionStorage === 'undefined') return;
	try {
		const keysToRemove: string[] = [];
		for (let i = 0; i < sessionStorage.length; i++) {
			const key = sessionStorage.key(i);
			if (key && key.startsWith('bcs_') && (key.endsWith('_autosave') || key.includes('_autosave:'))) {
				keysToRemove.push(key);
			}
		}
		for (const key of keysToRemove) {
			sessionStorage.removeItem(key);
		}
	} catch {
		// Ignore storage access errors
	}
}

/**
 * Checks whether any modal dialog is currently mounted in the DOM.
 */
export function hasOpenDialog(): boolean {
	if (typeof document === 'undefined') return false;
	return Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'));
}

const FOCUSABLE_SELECTOR = [
	'a[href]',
	'button:not([disabled])',
	'input:not([disabled]):not([type="hidden"])',
	'select:not([disabled])',
	'textarea:not([disabled])',
	'[tabindex]:not([tabindex="-1"])'
].join(', ');

/**
 * Locks body scroll, moves focus into `container`, traps `Tab` / `Shift+Tab`,
 * handles `Escape` via `onClose`, and restores focus + scroll on cleanup.
 */
export function attachDialogFocusTrap(container: HTMLElement, onClose?: () => void): () => void {
	if (typeof document === 'undefined' || typeof window === 'undefined') return () => {};

	const prevOverflow = document.body.style.overflow;
	const previousFocused =
		document.activeElement instanceof HTMLElement ? document.activeElement : null;

	document.body.style.overflow = 'hidden';

	function getFocusable(): HTMLElement[] {
		return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
			(el) => el.offsetParent !== null || el === document.activeElement
		);
	}

	const focusables = getFocusable();
	if (focusables.length > 0) {
		focusables[0].focus();
	} else {
		if (!container.hasAttribute('tabindex')) {
			container.setAttribute('tabindex', '-1');
		}
		container.focus();
	}

	function onKeyDown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.preventDefault();
			onClose?.();
			return;
		}
		if (e.key !== 'Tab') return;

		const items = getFocusable();
		if (items.length === 0) {
			e.preventDefault();
			return;
		}
		const first = items[0];
		const last = items[items.length - 1];
		const active = document.activeElement;

		if (e.shiftKey) {
			if (active === first || !container.contains(active)) {
				e.preventDefault();
				last.focus();
			}
		} else if (active === last || !container.contains(active)) {
			e.preventDefault();
			first.focus();
		}
	}

	window.addEventListener('keydown', onKeyDown);
	return () => {
		window.removeEventListener('keydown', onKeyDown);
		document.body.style.overflow = prevOverflow;
		if (previousFocused && document.contains(previousFocused)) {
			previousFocused.focus();
		}
	};
}

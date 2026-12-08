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
 * Computes an absolute wall-clock deadline (epoch ms) from a duration in seconds.
 */
export function createDeadlineTimestamp(durationSeconds: number, now = Date.now()): number {
	return now + Math.max(0, durationSeconds) * 1000;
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
	intervalMs = 250
): () => void {
	let expired = false;

	function tick() {
		if (expired) return;
		const deadline = getDeadline();
		if (deadline === null) return;
		const remaining = computeRemainingSeconds(deadline);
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

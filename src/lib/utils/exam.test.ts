import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	attachBeforeUnloadGuard,
	clearAllExamAutosaves,
	computeClockOffsetMs,
	computeRemainingSeconds,
	createDeadlineTimestamp,
	getScopedAutosaveKey,
	getSyncedNow,
	parseIsoTimestamp,
	readExamAutosave,
	removeExamAutosave,
	resolveAuthoritativeDeadline,
	startWallClockTicker,
	writeExamAutosave
} from './exam';

describe('exam utilities', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it('creates deadline timestamps and computes remaining seconds cleanly', () => {
		const now = 1_700_000_000_000;
		const deadline = createDeadlineTimestamp(90, now);
		expect(deadline).toBe(now + 90_000);
		expect(computeRemainingSeconds(deadline, now)).toBe(90);
		expect(computeRemainingSeconds(deadline, now + 15_200)).toBe(75);
		expect(computeRemainingSeconds(deadline, now + 95_000)).toBe(0);
	});

	it('safely reads and writes autosave payloads in sessionStorage', () => {
		const store = new Map<string, string>();
		vi.stubGlobal('sessionStorage', {
			getItem: (k: string) => store.get(k) ?? null,
			setItem: (k: string, v: string) => {
				store.set(k, v);
			}
		});

		writeExamAutosave('test_key', { stage: 'running', activeIndex: 3 });
		expect(readExamAutosave<{ stage: string; activeIndex: number }>('test_key')).toEqual({
			stage: 'running',
			activeIndex: 3
		});

		store.set('corrupt_key', '{bad-json');
		expect(readExamAutosave('corrupt_key')).toBeNull();

		store.set('array_key', '[1,2,3]');
		expect(readExamAutosave('array_key')).toBeNull();
	});

	it('handles sessionStorage errors gracefully', () => {
		vi.stubGlobal('sessionStorage', {
			getItem: () => {
				throw new Error('denied');
			},
			setItem: () => {
				throw new Error('quota');
			}
		});

		expect(() => writeExamAutosave('k', { a: 1 })).not.toThrow();
		expect(readExamAutosave('k')).toBeNull();
	});

	it('ticks on a wall-clock interval and fires onExpire once when deadline passes', () => {
		const now = 1_000_000;
		vi.setSystemTime(now);
		const deadline = createDeadlineTimestamp(2, now);
		const onTick = vi.fn();
		const onExpire = vi.fn();

		const stop = startWallClockTicker(() => deadline, onTick, onExpire, 250);
		expect(onTick).toHaveBeenCalledWith(2);
		expect(onExpire).not.toHaveBeenCalled();

		vi.advanceTimersByTime(1000);
		expect(onTick).toHaveBeenLastCalledWith(1);
		expect(onExpire).not.toHaveBeenCalled();

		vi.advanceTimersByTime(1000);
		expect(onTick).toHaveBeenLastCalledWith(0);
		expect(onExpire).toHaveBeenCalledTimes(1);

		vi.advanceTimersByTime(1000);
		expect(onExpire).toHaveBeenCalledTimes(1);
		stop();
	});

	it('attaches and cleans up beforeunload guard only when active', () => {
		const listeners = new Map<string, EventListener>();
		vi.stubGlobal('window', {
			addEventListener: (name: string, fn: EventListener) => listeners.set(name, fn),
			removeEventListener: (name: string, fn: EventListener) => {
				if (listeners.get(name) === fn) listeners.delete(name);
			}
		});

		let active = true;
		const cleanup = attachBeforeUnloadGuard(() => active);
		const handler = listeners.get('beforeunload');
		expect(handler).toBeDefined();

		const evt1 = { preventDefault: vi.fn(), returnValue: undefined as unknown };
		handler!(evt1 as unknown as Event);
		expect(evt1.preventDefault).toHaveBeenCalledTimes(1);
		expect(evt1.returnValue).toBe('');

		active = false;
		const evt2 = { preventDefault: vi.fn(), returnValue: undefined as unknown };
		handler!(evt2 as unknown as Event);
		expect(evt2.preventDefault).not.toHaveBeenCalled();

		cleanup();
		expect(listeners.has('beforeunload')).toBe(false);
	});

	it('scopes autosave keys by participant and username and cleans them safely', () => {
		expect(getScopedAutosaveKey('bcs_tiu_autosave', 'Karyawan', 'Raka@BCS.co.id')).toBe(
			'bcs_tiu_autosave:karyawan:raka@bcs.co.id'
		);
		expect(getScopedAutosaveKey('bcs_tiu_autosave', '', '')).toBe(
			'bcs_tiu_autosave:default:guest'
		);

		const store = new Map<string, string>();
		vi.stubGlobal('sessionStorage', {
			get length() {
				return store.size;
			},
			key: (i: number) => Array.from(store.keys())[i] ?? null,
			getItem: (k: string) => store.get(k) ?? null,
			setItem: (k: string, v: string) => store.set(k, v),
			removeItem: (k: string) => store.delete(k)
		});

		store.set('bcs_tiu_autosave:karyawan:a', '{}');
		store.set('bcs_cfit_autosave', '{}');
		store.set('unrelated_key', 'keep');

		removeExamAutosave('bcs_cfit_autosave');
		expect(store.has('bcs_cfit_autosave')).toBe(false);

		store.set('bcs_papi_autosave:kandidat-magang:b', '{}');
		clearAllExamAutosaves();
		expect(store.has('bcs_tiu_autosave:karyawan:a')).toBe(false);
		expect(store.has('bcs_papi_autosave:kandidat-magang:b')).toBe(false);
		expect(store.get('unrelated_key')).toBe('keep');
	});

	it('parses ISO timestamps, computes server clock offset, and resolves authoritative deadlines', () => {
		const clientNow = 1_700_000_000_000;
		const serverNowIso = new Date(clientNow + 120_000).toISOString();

		expect(parseIsoTimestamp(serverNowIso)).toBe(clientNow + 120_000);
		expect(parseIsoTimestamp('invalid-date')).toBeNull();
		expect(parseIsoTimestamp(null)).toBeNull();

		const offset = computeClockOffsetMs(serverNowIso, clientNow);
		expect(offset).toBe(120_000);
		expect(getSyncedNow(offset!, clientNow)).toBe(clientNow + 120_000);

		const serverExpiresIso = new Date(clientNow + 420_000).toISOString();
		expect(
			resolveAuthoritativeDeadline({
				expiresAt: serverExpiresIso,
				durationSeconds: 600,
				clockOffsetMs: offset!,
				existingDeadline: clientNow + 999_999,
				clientNow
			})
		).toBe(clientNow + 420_000);

		expect(
			resolveAuthoritativeDeadline({
				expiresAt: null,
				durationSeconds: 300,
				clockOffsetMs: offset!,
				existingDeadline: clientNow + 250_000,
				clientNow
			})
		).toBe(clientNow + 250_000);

		expect(
			resolveAuthoritativeDeadline({
				expiresAt: null,
				durationSeconds: 300,
				clockOffsetMs: offset!,
				existingDeadline: null,
				clientNow
			})
		).toBe(clientNow + 120_000 + 300_000);
	});

	it('supports custom synced clock in startWallClockTicker', () => {
		const clientNow = 1_000_000;
		vi.setSystemTime(clientNow);
		const offsetMs = 5_000;
		const deadline = clientNow + offsetMs + 2_000;
		const onTick = vi.fn();
		const onExpire = vi.fn();

		const stop = startWallClockTicker(
			() => deadline,
			onTick,
			onExpire,
			500,
			() => getSyncedNow(offsetMs)
		);
		expect(onTick).toHaveBeenCalledWith(2);
		expect(onExpire).not.toHaveBeenCalled();

		vi.advanceTimersByTime(2000);
		expect(onTick).toHaveBeenLastCalledWith(0);
		expect(onExpire).toHaveBeenCalledTimes(1);
		stop();
	});
});

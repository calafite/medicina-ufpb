/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

/** carries simulator counts to registration inside the same browser tab. */

const KEY = "medicina-ufpb:acertos";

/**
 * keeps the typed counts until the tab closes.
 * @param counts four field values.
 */
export function keepDraft(counts: readonly string[]): void {
	sessionStorage.setItem(KEY, JSON.stringify(counts));
}

/**
 * restores counts typed in the simulator.
 * @returns four field values, or null when nothing valid was kept.
 */
export function readDraft(): string[] | null {
	try {
		const value: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
		const valid =
			Array.isArray(value) &&
			value.length === 4 &&
			value.every((count) => typeof count === "string");
		return valid ? value : null;
	} catch {
		return null;
	}
}

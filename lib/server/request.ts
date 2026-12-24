/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

/** guards mutating requests and shapes safe responses. */

import { getSettings } from "./settings";

/**
 * requires a browser request sent by a page of this site.
 * @param request incoming mutation.
 * @returns whether the origin header matches the configured origin.
 */
export function isSameOrigin(request: Request): boolean {
	return request.headers.get("origin") === getSettings().origin;
}

/**
 * reads a body while enforcing a byte limit on the actual stream.
 * @param request incoming request.
 * @param maximumBytes largest accepted size.
 * @returns the bytes, or null when the body is missing or too large.
 */
export async function readBody(
	request: Request,
	maximumBytes: number,
): Promise<Buffer | null> {
	const reader = request.body?.getReader();
	if (!reader) return null;
	const parts: Uint8Array[] = [];
	let total = 0;
	for (let part = await reader.read(); !part.done; part = await reader.read()) {
		total += part.value.byteLength;
		if (total > maximumBytes) {
			await reader.cancel();
			return null;
		}
		parts.push(part.value);
	}
	return Buffer.concat(parts);
}

/**
 * builds a refusal with a fixed code that the interface can translate.
 * @param status HTTP status.
 * @param code stable reason without private details.
 * @returns an uncached JSON response.
 */
export function refuse(status: number, code: string): Response {
	return Response.json(
		{ error: code },
		{ status, headers: { "cache-control": "no-store" } },
	);
}

/**
 * hides an unexpected failure from the visitor and logs only its type.
 * @param error failure caught at the route boundary.
 * @returns a generic server error.
 */
export function reportFailure(error: unknown): Response {
	const kind = error instanceof Error ? error.name : "unknown";
	console.error(`request failed: ${kind}`);
	return refuse(503, "unavailable");
}

/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import { type NextRequest, NextResponse } from "next/server";
import { getConfig } from "./config";
import { type DemoSession, readSession } from "./sessions";

/** describes a bounded request body without disclosing parser diagnostics. */
export type BodyResult =
	| { ok: true; value: unknown }
	| { ok: false; status: 400 | 413 };

/**
 * returns a safe json response for route failures.
 * the public body is fixed so database and parser details cannot escape.
 */
export function failure(
	status: number,
	message = "request refused",
): NextResponse {
	return NextResponse.json({ error: message }, { status });
}

/**
 * confirms that local demo access is explicitly enabled and not on vercel.
 * configuration failures are treated as disabled at the public boundary.
 */
export function demoEnabled(): boolean {
	try {
		return getConfig().enabled;
	} catch {
		return false;
	}
}

/**
 * checks that a mutating request comes from the same origin as its host.
 * missing, malformed, or cross-origin values fail closed.
 */
export function sameOrigin(request: NextRequest): boolean {
	const origin = request.headers.get("origin");
	if (!origin) return false;
	try {
		const parsedOrigin = new URL(origin);
		const host = request.headers.get("host");
		return (
			Boolean(host) &&
			parsedOrigin.host === host &&
			parsedOrigin.protocol === request.nextUrl.protocol
		);
	} catch {
		return false;
	}
}

/**
 * reads a bounded json body and distinguishes malformed data from oversized input.
 * checks the declared size and actual bytes before decoding to cap allocations.
 */
export async function readJson(
	request: NextRequest,
	maximumBytes = 16_384,
): Promise<BodyResult> {
	const declaredSize = Number(request.headers.get("content-length") ?? "0");
	if (Number.isFinite(declaredSize) && declaredSize > maximumBytes)
		return { ok: false, status: 413 };
	try {
		const reader = request.body?.getReader();
		if (!reader) return { ok: false, status: 400 };
		const parts: Uint8Array[] = [];
		let total = 0;
		while (true) {
			const result = await reader.read();
			if (result.done) break;
			total += result.value.byteLength;
			if (total > maximumBytes) {
				await reader.cancel();
				return { ok: false, status: 413 };
			}
			parts.push(result.value);
		}
		const bytes = new Uint8Array(total);
		let offset = 0;
		for (const part of parts) {
			bytes.set(part, offset);
			offset += part.byteLength;
		}
		const value: unknown = JSON.parse(
			new TextDecoder("utf-8", { fatal: true }).decode(bytes),
		);
		return { ok: true, value };
	} catch {
		return { ok: false, status: 400 };
	}
}

/**
 * returns the server-owned session when its role matches the required operation.
 * missing sessions and mismatched roles share one refusal to avoid data disclosure.
 */
export async function authorize(
	request: NextRequest,
	role: DemoSession["role"],
): Promise<DemoSession | undefined> {
	const session = await readSession(request);
	return session?.role === role ? session : undefined;
}

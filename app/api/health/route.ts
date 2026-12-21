/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * confirms that the node route runtime is available without exposing service state.
 * returns a minimal response that does not depend on configuration or storage.
 */
export function GET(): NextResponse {
	return NextResponse.json({ status: "ok" });
}

/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import { getConfig } from "@/lib/server/config";

/**
 * validates local demo configuration before node route handling begins.
 * disabled deployments remain inert and vercel cannot activate the demo mode.
 */
export function register(): void {
	if (process.env.NEXT_RUNTIME === "nodejs") getConfig();
}

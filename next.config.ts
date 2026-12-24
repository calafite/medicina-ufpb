/*
 * author: Walter Linhares
 * created: 2026-12-21
 * modified: 2026-12-24
 */
import type { NextConfig } from "next";

/**
 * bounds build concurrency and adds browser protections to every response.
 */
const nextConfig: NextConfig = {
	agentRules: false,
	devIndicators: false,
	experimental: { agentUpgrade: false, cpus: 1 },
	poweredByHeader: false,
	serverExternalPackages: ["mongodb", "sharp"],
	/** forbids framing, type sniffing, and full referrers on other sites. */
	async headers() {
		return [
			{
				source: "/:path*",
				headers: [
					{ key: "X-Frame-Options", value: "DENY" },
					{ key: "X-Content-Type-Options", value: "nosniff" },
					{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
				],
			},
		];
	},
};

export default nextConfig;

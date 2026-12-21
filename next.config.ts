/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import type { NextConfig } from "next";

/**
 * keeps node route handlers local and bounds build concurrency.
 */
const nextConfig: NextConfig = {
	agentRules: false,
	devIndicators: false,
	experimental: { agentUpgrade: false, cpus: 1 },
	serverExternalPackages: ["mongodb", "sharp"],
};

export default nextConfig;

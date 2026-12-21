/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
/** holds validated settings for the explicitly local synthetic preview. */
export type DemoConfig = {
	enabled: boolean;
	mongoUri: string;
	databaseName: string;
	veteranSecret: string;
	seatCount: number;
	years: number[];
};

const ALLOWED_KEYS = new Set([
	"DEMO_MODE",
	"MONGODB_URI",
	"MONGODB_DB",
	"DEMO_VETERAN_SECRET",
	"DEMO_SEAT_COUNT",
	"DEMO_ENEM_YEARS",
]);

/**
 * validates the environment and fails closed outside a local opt-in.
 * vercel always disables the demo even if its mode variable is set to local.
 */
export function getConfig(): DemoConfig {
	const unknownKeys = Object.keys(process.env).filter(
		(key) => key.startsWith("DEMO_") && !ALLOWED_KEYS.has(key),
	);
	if (unknownKeys.length > 0) throw new Error("invalid demo configuration");

	const enabled = process.env.DEMO_MODE === "local" && !process.env.VERCEL;
	if (!enabled) {
		return {
			enabled: false,
			mongoUri: "",
			databaseName: "",
			veteranSecret: "",
			seatCount: 0,
			years: [],
		};
	}

	const mongoUri = required("MONGODB_URI");
	const databaseName = required("MONGODB_DB");
	const veteranSecret = required("DEMO_VETERAN_SECRET");
	const seatCount = positiveInteger(required("DEMO_SEAT_COUNT"));
	const years = parseYears(required("DEMO_ENEM_YEARS"));
	if (
		!isLocalMongoUri(mongoUri) ||
		!/^[A-Za-z0-9_-]{1,63}$/.test(databaseName) ||
		veteranSecret.length < 24
	)
		throw new Error("invalid demo configuration");
	return { enabled, mongoUri, databaseName, veteranSecret, seatCount, years };
}

/**
 * permits only loopback mongodb uris for synthetic data isolation.
 * remote hosts and srv records are rejected before any connection is opened.
 */
function isLocalMongoUri(value: string): boolean {
	try {
		const uri = new URL(value);
		return (
			uri.protocol === "mongodb:" &&
			(uri.hostname === "localhost" ||
				uri.hostname === "127.0.0.1" ||
				uri.hostname === "[::1]")
		);
	} catch {
		return false;
	}
}

/**
 * reads a required environment value without returning its contents in an error.
 * missing settings fail during route validation rather than selecting an implicit default.
 */
function required(key: string): string {
	const value = process.env[key];
	if (!value || value.trim() !== value)
		throw new Error("invalid demo configuration");
	return value;
}

/**
 * accepts only positive decimal integers within the safe javascript range.
 * invalid or overflowing values produce a sanitized configuration failure.
 */
function positiveInteger(value: string): number {
	if (!/^[1-9]\d{0,5}$/.test(value))
		throw new Error("invalid demo configuration");
	return Number(value);
}

/**
 * parses a unique, bounded list of supported years.
 * duplicate, malformed, or out-of-range entries fail instead of being normalized.
 */
function parseYears(value: string): number[] {
	const entries = value.split(",");
	if (entries.length < 1 || entries.length > 10)
		throw new Error("invalid demo configuration");
	const years = entries.map((entry) => {
		if (!/^20\d{2}$/.test(entry)) throw new Error("invalid demo configuration");
		return Number(entry);
	});
	if (new Set(years).size !== years.length)
		throw new Error("invalid demo configuration");
	return years;
}

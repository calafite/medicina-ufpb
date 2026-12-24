/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

/** reads the deployment settings once and refuses incomplete values. */

/** holds every operator setting needed by the server. */
export type Settings = {
	/** connection string of the MongoDB deployment. */
	mongoUri: string;
	/** database that holds accounts, results, and photos. */
	databaseName: string;
	/** signing secret for session cookies. */
	authSecret: string;
	/** public origin that browsers use to reach the site. */
	origin: string;
	/** private code that lets current students register as veterans. */
	veteranCode: string;
	/** ENEM years open for results, newest first. */
	years: readonly number[];
};

const MINIMUM_SECRET_LENGTH = 32;
const MINIMUM_CODE_LENGTH = 12;
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

let cached: Settings | undefined;

/**
 * validates the environment on first use and reuses the result.
 * @returns the complete server settings.
 * @throws with the name of the bad setting, never its value.
 */
export function getSettings(): Settings {
	cached ??= readSettings(process.env);
	return cached;
}

/**
 * parses settings from an explicit source so tests need no global state.
 * @param source environment variables by name.
 * @returns validated settings.
 * @throws with the name of the first missing or malformed setting.
 */
export function readSettings(
	source: Readonly<Record<string, string | undefined>>,
): Settings {
	const mongoUri = required(source, "MONGODB_URI");
	if (!/^mongodb(\+srv)?:\/\//.test(mongoUri)) refuse("MONGODB_URI");
	const databaseName = required(source, "MONGODB_DB");
	if (!/^[A-Za-z0-9_-]{1,38}$/.test(databaseName)) refuse("MONGODB_DB");
	const authSecret = required(source, "AUTH_SECRET");
	if (authSecret.length < MINIMUM_SECRET_LENGTH) refuse("AUTH_SECRET");
	const veteranCode = required(source, "VETERAN_CODE");
	if (veteranCode.length < MINIMUM_CODE_LENGTH) refuse("VETERAN_CODE");
	return {
		mongoUri,
		databaseName,
		authSecret,
		origin: readOrigin(required(source, "APP_ORIGIN")),
		veteranCode,
		years: readYears(required(source, "ENEM_YEARS")),
	};
}

/**
 * reads one nonempty value without surrounding spaces.
 * @param source environment variables by name.
 * @param name setting to read.
 * @returns the unchanged value.
 * @throws when the setting is missing or padded.
 */
function required(
	source: Readonly<Record<string, string | undefined>>,
	name: string,
): string {
	const value = source[name];
	if (!value || value.trim() !== value) return refuse(name);
	return value;
}

/**
 * accepts https origins, and plain http only on this machine.
 * @param value configured public origin.
 * @returns the normalized origin.
 * @throws when the value has a path or an unsafe scheme.
 */
function readOrigin(value: string): string {
	const url = URL.canParse(value) ? new URL(value) : refuse("APP_ORIGIN");
	const secure =
		url.protocol === "https:" ||
		(url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname));
	if (!secure || url.origin !== value) refuse("APP_ORIGIN");
	return url.origin;
}

/**
 * reads a comma-separated list of distinct ENEM years.
 * @param value configured list.
 * @returns years sorted from newest to oldest.
 * @throws when a year is malformed or repeated.
 */
function readYears(value: string): readonly number[] {
	const entries = value.split(",");
	const valid = entries.every((entry) => /^20\d{2}$/.test(entry));
	if (!valid || new Set(entries).size !== entries.length) refuse("ENEM_YEARS");
	return entries.map(Number).sort((left, right) => right - left);
}

/**
 * stops startup with a message that is safe to log.
 * @param name setting that failed validation.
 * @throws always.
 */
function refuse(name: string): never {
	throw new Error(`invalid setting: ${name}`);
}

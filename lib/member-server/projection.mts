/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */

/** projects one private member record into a public leaderboard allowlist. */

/** represents only fields safe for a signed-in member leaderboard row. */
export type LeaderboardRow = {
	/** normalized public username. */
	username: string;
	/** one-based competition rank. */
	rank: number;
	/** aggregate score in integer hundredths. */
	score: number;
	/** whether the row belongs to the signed-in member. */
	isMine: boolean;
};

const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,29}$/i;

/**
 * accepts only non-null records and excludes arrays from source candidates.
 * @param value unknown source projection candidate.
 * @returns whether the value is a key-value record.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * normalizes an ascii public username and rejects email-like values.
 * @param value unknown source username.
 * @returns normalized username or undefined when invalid.
 */
function normalizeUsername(value: unknown): string | undefined {
	if (typeof value !== "string") {
		return undefined;
	}

	const username = value.trim();
	return USERNAME_PATTERN.test(username) ? username.toLowerCase() : undefined;
}

/**
 * projects and validates a source row without copying private fields.
 * accepts only a safe rank, integer-hundredths score, and caller marker.
 * @param source unknown persistence projection candidate.
 * @returns a four-field public row or undefined when its safe fields are invalid.
 */
export function projectLeaderboardRow(
	source: unknown,
): LeaderboardRow | undefined {
	if (!isRecord(source)) {
		return undefined;
	}

	const username = normalizeUsername(source.username);
	const rank = source.rank;
	const score = source.score;
	const isMine = source.isMine;
	if (
		username === undefined ||
		!Number.isSafeInteger(rank) ||
		Number(rank) < 1 ||
		!Number.isSafeInteger(score) ||
		Number(score) < 0 ||
		typeof isMine !== "boolean"
	) {
		return undefined;
	}

	return {
		username,
		rank: Number(rank),
		score: Number(score),
		isMine,
	};
}

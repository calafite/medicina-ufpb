/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */

/** verifies the leaderboard projection excludes private account fields. */

import assert from "node:assert/strict";
import test from "node:test";
import { projectLeaderboardRow } from "../../lib/member-server/projection.mts";

/**
 * returns only normalized username, rank, score, and caller-relative ownership.
 */
test("leaderboard projection allowlists four public fields", function allowlistLeaderboardFields() {
	const source = {
		username: "Aluno_1",
		rank: 4,
		score: 9220,
		isMine: true,
		fullName: "Synthetic Private Name",
		email: "synthetic@example.edu",
		phone: "+55 11 90000-0000",
		memberId: "synthetic-internal-id",
		credential: "synthetic-credential",
		session: "synthetic-session",
	};

	assert.deepEqual(projectLeaderboardRow(source), {
		username: "aluno_1",
		rank: 4,
		score: 9220,
		isMine: true,
	});
});

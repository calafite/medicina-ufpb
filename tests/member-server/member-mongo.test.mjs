// author: Walter Linhares
// created: 2026-12-20
// modified: 2026-12-20
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { MongoClient } from "mongodb";
import { createMongoMemberRepository } from "../../lib/server/member-repository.mts";

/**
 * verifies the first result and private profile share one durable member record.
 * the only database identity is synthetic and the temporary database is dropped.
 */
test(
	"registration persists profile and result in one document",
	testAtomicInsert,
);

/**
 * inserts a complete official result and checks exact durable fields.
 * the record starts pending and contains no credential or contact email.
 */
async function testAtomicInsert() {
	const uri = requireMongoUri();
	const databaseName = `member_fixture_${randomUUID().replaceAll("-", "")}`;
	const client = new MongoClient(uri, {
		serverSelectionTimeoutMS: 3000,
		connectTimeoutMS: 3000,
	});

	try {
		await client.connect();
		const database = client.db(databaseName);
		const users = database.collection("user");
		const repository = createMongoMemberRepository(
			database.collection("member_profiles"),
			users,
		);
		await repository.ensureIndexes();
		const email = "synthetic-member@example.test";
		const username = "sintetico_1";
		const identity = await users.insertOne({
			email,
			username,
			emailVerified: false,
		});
		const authUserId = identity.insertedId.toHexString();
		await assert.rejects(users.insertOne({ email, username: "other_name" }), {
			code: 11000,
		});
		await assert.rejects(
			users.insertOne({ email: "other@example.test", username }),
			{ code: 11000 },
		);

		const result = await repository.commitRegistrationAtomically({
			pendingCredential: { reference: authUserId },
			profile: {
				username: "sintetico_1",
				fullName: "Pessoa Sintética",
				phone: "+55 11 90000-0001",
			},
			result: {
				year: 2026,
				phase: "scores",
				scores: [120000, 120000, 120000, 120000, 100000],
			},
		});

		assert.deepEqual(result, { ok: true });
		assert.equal(
			await database.collection("member_profiles").countDocuments(),
			1,
		);
		const stored = await database
			.collection("member_profiles")
			.findOne({ authUserId });
		assert.ok(stored);
		assert.deepEqual(
			{
				authUserId: stored.authUserId,
				fullName: stored.fullName,
				phone: stored.phone,
				result: stored.result,
				status: stored.status,
			},
			{
				authUserId,
				fullName: "Pessoa Sintética",
				phone: "+55 11 90000-0001",
				result: {
					year: 2026,
					phase: "scores",
					scores: [120000, 120000, 120000, 120000, 100000],
				},
				status: "pending_verification",
			},
		);
		assert.equal("password" in stored, false);
		assert.equal("email" in stored, false);
		assert.equal(await repository.hasActiveMembership(email), false);
		await users.updateOne(
			{ _id: identity.insertedId },
			{ $set: { emailVerified: true } },
		);
		assert.equal(await repository.hasActiveMembership(username), false);
		await repository.activateMembership(authUserId);
		assert.equal(await repository.hasActiveMembership(email), true);
		assert.equal(await repository.hasActiveMembership(username), true);
	} finally {
		await client.db(databaseName).dropDatabase();
		await client.close();
	}
}

/**
 * requires an explicit loopback replica-set URI for the disposable fixture.
 * an omitted or remote target fails before a test can connect to production data.
 * @returns the caller-provided local mongodb connection string.
 */
function requireMongoUri() {
	const uri = process.env.MEMBER_MONGO_TEST_URI;
	assert.ok(uri, "member mongo test uri is required");
	const parsed = new URL(uri);
	assert.equal(parsed.protocol, "mongodb:");
	assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(parsed.hostname));
	assert.equal(parsed.searchParams.get("replicaSet"), "rs0");
	return uri;
}

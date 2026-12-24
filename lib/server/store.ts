/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

/** owns the MongoDB connection, document shapes, and indexes. */

import {
	type Binary,
	type Collection,
	type Db,
	MongoClient,
	type ObjectId,
} from "mongodb";
import { getSettings } from "./settings";

/** separates applicants from current medicine students. */
export type Role = "applicant" | "veteran";

/** separates model estimates from averages of official grades. */
export type Phase = "counts" | "scores";

/** stores the private profile linked to one account. */
export type MemberDocument = {
	/** account identifier owned by the auth library. */
	userId: string;
	/** public name, copied because it can never change. */
	username: string;
	/** private real name, visible only to veterans. */
	fullName: string;
	/** private contact address, visible only to veterans. */
	email: string;
	/** private phone, visible only to veterans. */
	phone: string;
	/** access level granted at registration. */
	role: Role;
	/** registration time. */
	createdAt: Date;
};

/** stores one ranked average per member, year, and phase. */
export type ResultDocument = {
	/** account identifier owned by the auth library. */
	userId: string;
	/** public name shown in the ranking. */
	username: string;
	/** ENEM year. */
	year: number;
	/** whether the average is estimated or official. */
	phase: Phase;
	/** private model inputs, kept only for estimates. */
	counts?: readonly number[];
	/** private expected essay grade in hundredths, when the member gave one. */
	expectedEssay?: number;
	/** average in hundredths of a point. */
	averageHundredths: number;
	/** likely range, present only for estimates. */
	rangeHundredths?: readonly [number, number];
	/** model version or averaging rule behind the value. */
	source: string;
	/** time of the last submission. */
	updatedAt: Date;
};

/** stores one published photo. */
export type PhotoDocument = {
	/** caption that also describes the photo to screen readers. */
	caption: string;
	/** clean re-encoded image bytes. */
	image: Binary;
	/** image width in pixels. */
	width: number;
	/** image height in pixels. */
	height: number;
	/** veteran who published it. */
	userId: string;
	/** publication time. */
	createdAt: Date;
};

/** counts registrations from one hashed address during one hour. */
type AttemptDocument = {
	/** hashed address and hour. */
	key: string;
	/** attempts seen in the window. */
	count: number;
	/** time after which MongoDB removes the record. */
	expiresAt: Date;
};

/** groups the collections used by the application. */
export type Store = {
	/** connection shared with the auth library. */
	client: MongoClient;
	/** selected database. */
	database: Db;
	/** private member profiles. */
	members: Collection<MemberDocument>;
	/** ranked averages. */
	results: Collection<ResultDocument>;
	/** published photos. */
	photos: Collection<PhotoDocument>;
	/** registration throttle. */
	attempts: Collection<AttemptDocument>;
};

/** identifies a stored photo. */
export type PhotoId = ObjectId;

let opening: Promise<Store> | undefined;

/**
 * opens one shared connection per server process.
 * a failed attempt is forgotten so the next request can retry.
 * @returns ready collections with their indexes in place.
 * @throws when MongoDB cannot be reached within five seconds.
 */
export function getStore(): Promise<Store> {
	opening ??= openStore().catch((error: unknown) => {
		opening = undefined;
		throw error;
	});
	return opening;
}

/**
 * connects and creates indexes, which is a no-op when they already exist.
 * the pool stays small because each serverless instance owns one.
 * @returns the opened store.
 */
async function openStore(): Promise<Store> {
	const { mongoUri, databaseName } = getSettings();
	const client = await new MongoClient(mongoUri, {
		maxPoolSize: 5,
		maxIdleTimeMS: 60_000,
		serverSelectionTimeoutMS: 5_000,
		ignoreUndefined: true,
	}).connect();
	const database = client.db(databaseName);
	const store: Store = {
		client,
		database,
		members: database.collection("members"),
		results: database.collection("results"),
		photos: database.collection("photos"),
		attempts: database.collection("attempts"),
	};
	try {
		await createIndexes(store);
	} catch (error) {
		await client.close();
		throw error;
	}
	return store;
}

/**
 * enforces unique identities and supports ranking without scans.
 * @param store opened collections.
 * @returns after MongoDB confirms every index.
 */
async function createIndexes(store: Store): Promise<void> {
	const users = store.database.collection("user");
	await Promise.all([
		users.createIndex({ email: 1 }, { unique: true }),
		users.createIndex({ username: 1 }, { unique: true }),
		store.members.createIndex({ userId: 1 }, { unique: true }),
		store.results.createIndex(
			{ userId: 1, year: 1, phase: 1 },
			{ unique: true },
		),
		store.results.createIndex({ year: 1, phase: 1, averageHundredths: -1 }),
		store.attempts.createIndex({ key: 1 }, { unique: true }),
		store.attempts.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
	]);
}

/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import { type Collection, type Document, MongoClient } from "mongodb";
import { getConfig } from "./config";

let clientPromise: Promise<MongoClient> | undefined;

/**
 * returns one typed collection from the configured local database.
 * connection and selection failures propagate for safe handling at the route boundary.
 */
export async function getCollection<T extends Document>(
	name: string,
): Promise<Collection<T>> {
	const client = await connectClient();
	return client.db(getConfig().databaseName).collection<T>(name);
}

/**
 * connects once to the configured mongodb service and reuses the owned client.
 * the driver applies finite selection and operation timeouts to bound route latency.
 */
async function connectClient(): Promise<MongoClient> {
	if (!clientPromise) {
		const config = getConfig();
		clientPromise = new MongoClient(config.mongoUri, {
			serverSelectionTimeoutMS: 3000,
			connectTimeoutMS: 3000,
			maxPoolSize: 10,
		}).connect();
	}
	return clientPromise;
}

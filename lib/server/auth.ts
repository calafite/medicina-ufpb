/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

/** configures the auth library and resolves the signed-in member. */

import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { betterAuth } from "better-auth";
import { username } from "better-auth/plugins";
import { getSettings } from "./settings";
import { getStore, type MemberDocument } from "./store";

const MONTH_SECONDS = 60 * 60 * 24 * 30;

let opening: ReturnType<typeof createAuth> | undefined;

/**
 * shares one auth instance per server process and retries after a failure.
 * @returns the configured auth library.
 */
export function getAuth(): ReturnType<typeof createAuth> {
	opening ??= createAuth().catch((error: unknown) => {
		opening = undefined;
		throw error;
	});
	return opening;
}

/**
 * stores accounts and sessions beside the application data.
 * the library owns password hashing, cookies, and sign-in rate limits.
 * @returns a configured instance.
 */
async function createAuth() {
	const { authSecret, origin } = getSettings();
	const { client, database } = await getStore();
	return betterAuth({
		baseURL: origin,
		basePath: "/api/auth",
		secret: authSecret,
		trustedOrigins: [origin],
		database: mongodbAdapter(database, { client, transaction: false }),
		emailAndPassword: {
			enabled: true,
			minPasswordLength: 8,
			maxPasswordLength: 256,
		},
		plugins: [
			username({
				minUsernameLength: 3,
				maxUsernameLength: 30,
				usernameValidator: isUsername,
				immutableUsername: true,
				displayUsername: false,
			}),
		],
		session: { expiresIn: MONTH_SECONDS },
		rateLimit: { enabled: true, storage: "database" },
		telemetry: { enabled: false },
		logger: { level: "error" },
	});
}

/**
 * mirrors the username alphabet accepted by the registration parser.
 * @param value candidate username.
 * @returns whether it is a valid public name.
 */
function isUsername(value: string): boolean {
	return /^[a-z0-9][a-z0-9._-]{2,29}$/i.test(value);
}

/**
 * resolves the session cookie to a stored member and role.
 * the role always comes from the database, never from the request.
 * @param headers incoming request headers.
 * @returns the member, or null without a valid session.
 */
export async function getMember(
	headers: Headers,
): Promise<MemberDocument | null> {
	const auth = await getAuth();
	const session = await auth.api.getSession({ headers });
	if (!session) return null;
	const { members } = await getStore();
	return members.findOne(
		{ userId: session.user.id },
		{ projection: { _id: 0 } },
	);
}

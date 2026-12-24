/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

/** exercises real accounts and rankings against a running site and MongoDB. */

import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";

const ORIGIN = process.env.TEST_ORIGIN;
const VETERAN_CODE = process.env.VETERAN_CODE;
const RUN = Date.now().toString(36);
assert.ok(ORIGIN && VETERAN_CODE, "set TEST_ORIGIN and VETERAN_CODE");

/**
 * sends one JSON request the way a browser page of the site would.
 * @param path route path.
 * @param body JSON value.
 * @param options method, cookie, and origin overrides.
 * @returns the unread response.
 */
function send(path, body, options = {}) {
	return fetch(ORIGIN + path, {
		method: options.method ?? "POST",
		headers: {
			"content-type": "application/json",
			origin: options.origin ?? ORIGIN,
			cookie: options.cookie ?? "",
		},
		body: JSON.stringify(body),
	});
}

/**
 * reduces response cookies to a request header.
 * @param response sign-in or registration response.
 * @returns cookie pairs without attributes.
 */
function readCookie(response) {
	return response.headers
		.getSetCookie()
		.map((cookie) => cookie.split(";", 1)[0])
		.join("; ");
}

/**
 * builds one valid applicant with a unique identity.
 * @param name short label for this test.
 * @returns a registration body.
 */
function applicant(name) {
	return {
		email: `${name}.${RUN}@example.com`,
		username: `${name}-${RUN}`,
		password: "uma-senha-de-teste",
		fullName: `Pessoa ${name} Privada`,
		phone: "+55 83 99999-0000",
		result: { year: 2026, phase: "counts", counts: [38, 40, 38, 40] },
	};
}

/** a new applicant must be signed in at once and able to add grades. */
test("applicant registers, signs in, and saves grades", async () => {
	const body = applicant("ana");
	const created = await send("/api/register", body);
	assert.equal(created.status, 201);
	const cookie = readCookie(created);
	assert.ok(cookie);
	const scores = [70000, 70000, 70000, 80000, 96000];
	const essay = { ...body.result, essay: 90000 };
	const options = { method: "PUT", cookie };
	assert.equal((await send("/api/results", essay, options)).status, 204);
	const estimated = await fetch(`${ORIGIN}/painel`, { headers: { cookie } });
	assert.ok((await estimated.text()).includes("Se a redação vier como"));
	essay.essay = 100001;
	assert.equal((await send("/api/results", essay, options)).status, 400);
	const signIn = await fetch(`${ORIGIN}/entrar`, {
		headers: { cookie },
		redirect: "manual",
	});
	assert.equal(signIn.status, 307);

	const saved = await send(
		"/api/results",
		{ year: 2026, phase: "scores", scores },
		{ method: "PUT", cookie },
	);
	assert.equal(saved.status, 204);

	const byName = await send("/api/auth/sign-in/username", {
		username: body.username,
		password: body.password,
	});
	assert.equal(byName.status, 200);
	const byEmail = await send("/api/auth/sign-in/email", {
		email: body.email,
		password: body.password,
	});
	assert.equal(byEmail.status, 200);
	const again = await send("/api/register", body);
	assert.equal(again.status, 409);
});

/** refused requests must not create accounts or accept writes. */
test("unsafe and invalid requests are refused", async () => {
	const body = applicant("bia");
	const foreign = await send("/api/register", body, {
		origin: "https://example.org",
	});
	assert.equal(foreign.status, 403);
	const invalid = structuredClone(body);
	invalid.result.counts[0] = 46;
	assert.equal((await send("/api/register", invalid)).status, 400);
	const anonymous = await send("/api/results", body.result, { method: "PUT" });
	assert.equal(anonymous.status, 401);
	const bypass = await send("/api/auth/sign-up/email", {
		email: body.email,
		name: "bia",
		password: body.password,
	});
	assert.equal(bypass.status, 404);
	const wrongPassword = await send("/api/auth/sign-in/username", {
		username: body.username,
		password: "outra-senha",
	});
	assert.equal(wrongPassword.status, 401);
});

/** only holders of the class code may become veterans. */
test("veteran registration requires the class code", async () => {
	const { result: _result, ...profile } = applicant("vet");
	const refused = await send("/api/register", { ...profile, code: "errado" });
	assert.equal(refused.status, 403);
	const accepted = await send("/api/register", {
		...profile,
		code: VETERAN_CODE,
	});
	assert.equal(accepted.status, 201);
	const ranked = await send(
		"/api/results",
		{ year: 2026, phase: "counts", counts: [1, 1, 1, 1] },
		{ method: "PUT", cookie: readCookie(accepted) },
	);
	assert.equal(ranked.status, 403);
});

/**
 * uploads one generated photo as a browser form would.
 * @param cookie session cookies.
 * @param bytes file content.
 * @returns the unread response.
 */
function sendPhoto(cookie, bytes) {
	const form = new FormData();
	form.set("photo", new Blob([bytes], { type: "image/png" }), "foto.png");
	form.set("caption", `Foto de teste ${RUN}`);
	return fetch(`${ORIGIN}/api/photos`, {
		method: "POST",
		headers: { origin: ORIGIN, cookie },
		body: form,
	});
}

/** only veterans may publish, and only real images are accepted. */
test("veterans publish and remove photos", async () => {
	const { result: _result, ...profile } = applicant("foto");
	const veteran = readCookie(
		await send("/api/register", { ...profile, code: VETERAN_CODE }),
	);
	const outsider = readCookie(
		await send("/api/register", applicant("curiosa")),
	);
	const image = await sharp({
		create: { width: 64, height: 48, channels: 3, background: "#c2360a" },
	})
		.png()
		.toBuffer();
	assert.equal((await sendPhoto(outsider, image)).status, 403);
	assert.equal((await sendPhoto(veteran, Buffer.from("texto"))).status, 400);
	assert.equal((await sendPhoto(veteran, image)).status, 201);
	const page = await (await fetch(`${ORIGIN}/ufpb`)).text();
	const [figure = ""] = page
		.split("<figure>")
		.filter((part) => part.includes(`Foto de teste ${RUN}`));
	const [path] = figure.match(/\/api\/photos\/[0-9a-f]{24}/) ?? [];
	assert.ok(path);
	const served = await fetch(ORIGIN + path);
	assert.equal(served.headers.get("content-type"), "image/webp");
	const options = { method: "DELETE", cookie: veteran };
	assert.equal((await send(path, {}, options)).status, 204);
	assert.equal((await fetch(ORIGIN + path)).status, 404);
});

/** contacts must reach veterans only, and counts must reach nobody else. */
test("private data stays private", async () => {
	const body = applicant("dora");
	const owner = readCookie(await send("/api/register", body));
	const other = readCookie(await send("/api/register", applicant("elis")));
	const { result: _result, ...profile } = applicant("vera");
	const veteran = readCookie(
		await send("/api/register", { ...profile, code: VETERAN_CODE }),
	);
	const ranking = await fetch(`${ORIGIN}/painel`, {
		headers: { cookie: other },
	});
	const rankingText = (await ranking.text()).replaceAll('\\"', '"');
	assert.ok(rankingText.includes(body.username));
	for (const secret of [body.email, body.fullName, '"counts":[']) {
		assert.equal(rankingText.includes(secret), false, secret);
	}
	const list = await fetch(`${ORIGIN}/veteranos`, {
		headers: { cookie: veteran },
	});
	assert.equal(rankingText.includes("expectedEssay"), false);
	const listText = (await list.text()).replaceAll('\\"', '"');
	assert.ok(listText.includes(body.email));
	assert.equal(listText.includes('"counts":['), false);
	const blocked = await fetch(`${ORIGIN}/veteranos`, {
		headers: { cookie: other },
	});
	const anonymous = await fetch(`${ORIGIN}/veteranos`);
	for (const gate of [await blocked.text(), await anonymous.text()]) {
		assert.ok(gate.includes("Só para quem já estuda Medicina na UFPB"));
		for (const secret of [body.email, body.fullName, body.phone]) {
			assert.equal(gate.includes(secret), false, secret);
		}
	}

	const options = { method: "DELETE", cookie: owner };
	assert.equal((await send("/api/account", {}, options)).status, 204);
	assert.equal((await send("/api/account", {}, options)).status, 401);
	const after = await fetch(`${ORIGIN}/painel`, { headers: { cookie: other } });
	assert.equal((await after.text()).includes(body.username), false);
});

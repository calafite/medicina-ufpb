/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "./playwright.mjs";

/**
 * reports a safe local-session error and allows the candidate to retry.
 * both responses are controlled fixtures; no server session is created.
 */
test("candidate entry can retry after a session failure", async function candidateEntryRetriesSession() {
	const browser = await chromium.launch({ headless: true });
	const page = await browser.newPage();
	let sessionAttempts = 0;

	await page.route("**/api/demo/session", async function serveSession(route) {
		sessionAttempts += 1;
		await route.fulfill({ status: sessionAttempts === 1 ? 401 : 204 });
	});

	try {
		await page.goto("http://127.0.0.1:3001/");
		await page.getByRole("button", { name: "Entrar no simulador" }).click();
		await page
			.getByRole("alert")
			.getByText("Não foi possível iniciar a sessão. Tente novamente.")
			.waitFor();
		await page.getByRole("button", { name: "Entrar no simulador" }).click();
		await page.waitForURL("**/candidato");
		assert.equal(sessionAttempts, 2);
	} finally {
		await browser.close();
	}
});

/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "./playwright.mjs";

/**
 * starts the local synthetic applicant session from the public bulletin.
 * the test intercepts the session request so no api service or applicant data
 * is required. the page must expose the candidate action and report a clear
 * error if the local demo session cannot be created.
 */
test("candidate entry starts a local demo session", async function candidateEntryStartsSession() {
	const browser = await chromium.launch({ headless: true });
	const page = await browser.newPage();
	let sessionRequest = null;

	await page.route("**/api/demo/session", async function serveSession(route) {
		sessionRequest = route.request().postDataJSON();
		await route.fulfill({ status: 204 });
	});

	try {
		const response = await page.goto("http://127.0.0.1:3001/");
		assert.equal(response?.status(), 200, "the public bulletin should load");
		await page
			.getByRole("heading", {
				level: 1,
				name: "Simulador ENEM para Medicina UFPB",
			})
			.waitFor();
		await page
			.getByLabel("Perfil de demonstração")
			.selectOption("demo-applicant-01");
		await page.getByRole("button", { name: "Entrar no simulador" }).click();
		await page.waitForURL("**/candidato");
		assert.deepEqual(sessionRequest, {
			kind: "applicant",
			profile: "demo-applicant-01",
		});
	} finally {
		await browser.close();
	}
});

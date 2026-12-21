/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "./playwright.mjs";

/**
 * keeps unavailable counts and historical Redação context honest and separate.
 * a valid count write remains available for the later official score form.
 */
test("unsupported estimates stay unavailable without blocking official fields", async function unsupportedEstimatesStayEmpty() {
	const browser = await chromium.launch({ headless: true });
	const context = await browser.newContext();
	const page = await context.newPage();
	page.setDefaultTimeout(5000);
	let savedSubmission = null;

	await context.addCookies([
		{
			name: "demo_session",
			value: "fixture-only",
			domain: "127.0.0.1",
			path: "/",
			httpOnly: true,
			sameSite: "Strict",
		},
	]);
	/**
	 * captures the count payload without writing to a live service.
	 * @param route the intercepted submission request
	 * @returns nothing
	 */
	await page.route(
		"**/api/applicant/submission",
		async function serveSubmission(route) {
			savedSubmission = route.request().postDataJSON();
			await route.fulfill({ status: 201 });
		},
	);
	/**
	 * returns a valid count standing with no supported synthetic estimate.
	 * @param route the intercepted standing request
	 * @returns nothing
	 */
	await page.route(
		"**/api/applicant/standing?**",
		async function serveUnavailableStanding(route) {
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify({
					year: 2026,
					phase: "counts",
					counts: [44, 38, 42, 39],
					rank: null,
					cohortSize: 4,
					score: null,
					demoSeatLine: 1,
					boundary: null,
					official: false,
					disclaimer:
						"fictional comparison only; not an admission result or prediction",
					estimate: null,
				}),
			});
		},
	);
	/**
	 * returns a valid empty sample when no estimate is eligible.
	 * @param route the intercepted leaderboard request
	 * @returns nothing
	 */
	await page.route(
		"**/api/applicant/leaderboard?**",
		async function serveEmptyLeaderboard(route) {
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify({
					rows: [],
					sampleSize: 0,
					page: 1,
					pageSize: 10,
				}),
			});
		},
	);

	try {
		await page.goto("http://127.0.0.1:3001/candidato", {
			timeout: 20000,
			waitUntil: "networkidle",
		});
		await page.getByLabel("Linguagens").fill("44");
		await page.getByLabel("Humanas").fill("38");
		await page.getByLabel("Natureza").fill("42");
		await page.getByLabel("Matemática").fill("39");
		await page
			.getByRole("button", { name: "Salvar acertos e ver posição" })
			.click();
		await page
			.getByRole("heading", { name: "Estimativa sintética por área" })
			.waitFor();
		await page
			.getByRole("heading", { name: "Contexto histórico da Redação" })
			.waitFor();
		assert.deepEqual(savedSubmission, {
			year: 2026,
			phase: "counts",
			counts: [44, 38, 42, 39],
		});
		assert.match(
			await page.locator("body").innerText(),
			/Contexto histórico não disponível/,
		);
		assert.match(
			await page.locator("body").innerText(),
			/nenhuma nota pessoal é presumida/i,
		);
		assert.match(
			await page.locator("body").innerText(),
			/Nenhuma estimativa elegível nesta etapa/,
		);
		assert.doesNotMatch(
			await page.locator("body").innerText(),
			/Posição \d+ de/,
		);
		await page.getByLabel("Notas oficiais informadas").check();
		assert.equal(
			await page
				.locator(".score-fields")
				.getByLabel(/nota oficial informada/i)
				.count(),
			5,
		);
		assert.equal(await page.getByLabel("Redação").isVisible(), true);
	} finally {
		await browser.close();
	}
});

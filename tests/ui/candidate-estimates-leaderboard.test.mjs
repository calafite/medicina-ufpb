/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */
import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "./playwright.mjs";

/**
 * creates exactly the requested anonymous leaderboard rows for one page.
 * @param firstRank the competition rank on the first row
 * @param rowCount the bounded number of rows to create
 * @returns ordered fixture rows with no applicant identifiers
 */
function makeRows(firstRank, rowCount) {
	const rows = [];
	for (let index = 0; index < rowCount; index += 1) {
		const rank = firstRank + index;
		rows.push({ rank, score: 32000 - index, isMine: rank === 1 });
	}
	return rows;
}

/**
 * displays synthetic objective-area estimates and the private first board page.
 * all responses are controlled fixtures, with identity-free rows and a caller flag.
 */
test("counts show sourced estimates and a private leaderboard", async function countsShowEstimatesAndBoard() {
	const browser = await chromium.launch({ headless: true });
	const context = await browser.newContext();
	const page = await context.newPage();
	page.setDefaultTimeout(5000);
	const leaderboardUrls = [];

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
	 * acknowledges the synthetic count write without creating a real record.
	 * @param route the intercepted submission request
	 * @returns nothing
	 */
	await page.route(
		"**/api/applicant/submission",
		async function serveSubmission(route) {
			await route.fulfill({ status: 201 });
		},
	);
	/**
	 * returns supported area ranges and a separate historical essay context.
	 * @param route the intercepted standing request
	 * @returns nothing
	 */
	await page.route(
		"**/api/applicant/standing?**",
		async function serveStanding(route) {
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify({
					year: 2026,
					phase: "counts",
					counts: [42, 41, 40, 39],
					rank: 1,
					cohortSize: 12,
					score: 31750,
					demoSeatLine: 1,
					boundary: "clear",
					official: false,
					disclaimer:
						"fictional comparison only; not an admission result or prediction",
					estimate: {
						calibrationVersion: "demo-synthetic-v2",
						source: "synthetic",
						areas: [
							{ median: 32000, p10: 29000, p90: 36000 },
							{ median: 30500, p10: 27000, p90: 34000 },
							{ median: 33000, p10: 30000, p90: 38000 },
							{ median: 31500, p10: 28000, p90: 35500 },
						],
						essayContext: { median: 61000, p10: 54000, p90: 68000 },
					},
				}),
			});
		},
	);
	/**
	 * returns only the requested bounded identity-free fixture page.
	 * @param route the intercepted leaderboard request
	 * @returns nothing
	 */
	await page.route(
		"**/api/applicant/leaderboard?**",
		async function serveLeaderboard(route) {
			const requestUrl = new URL(route.request().url());
			leaderboardUrls.push(requestUrl.toString());
			const requestedPage = Number(requestUrl.searchParams.get("page"));
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify({
					rows: requestedPage === 1 ? makeRows(1, 10) : makeRows(11, 2),
					sampleSize: 12,
					page: requestedPage,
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
		await page.getByLabel("Linguagens").fill("42");
		await page.getByLabel("Humanas").fill("41");
		await page.getByLabel("Natureza").fill("40");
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
		await page
			.getByRole("heading", { name: "Classificação estimada" })
			.waitFor();
		assert.match(
			await page.locator("body").innerText(),
			/Calibração demo-synthetic-v2 · fonte sintética/,
		);
		const bodyText = (await page.locator("body").innerText()).replace(
			/\s+/g,
			" ",
		);
		assert.match(bodyText, /Linguagens: 320,00 · P10 290,00 · P90 360,00/);
		assert.match(bodyText, /Humanas: 305,00 · P10 270,00 · P90 340,00/);
		assert.match(bodyText, /Natureza: 330,00 · P10 300,00 · P90 380,00/);
		assert.match(bodyText, /Matemática: 315,00 · P10 280,00 · P90 355,00/);
		assert.match(bodyText, /Mediana 610,00 · P10 540,00 · P90 680,00/);
		assert.match(bodyText, /não estima sua redação/i);
		assert.match(bodyText, /não entra na classificação estimada/i);
		assert.match(leaderboardUrls[0], /year=2026&phase=counts&page=1/);
		assert.match(await page.locator("body").innerText(), /12 participantes/);
		assert.match(await page.locator("body").innerText(), /Você/);
		assert.doesNotMatch(
			await page.locator("body").innerText(),
			/chance|probabilidade/i,
		);
		await page.getByRole("button", { name: "Próxima página" }).click();
		await page.getByText("Página 2 de 2", { exact: true }).waitFor();
		assert.match(leaderboardUrls[1], /year=2026&phase=counts&page=2/);
	} finally {
		await browser.close();
	}
});

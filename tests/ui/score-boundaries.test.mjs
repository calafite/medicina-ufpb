// author: Walter Linhares
// created: 2026-12-20
// modified: 2026-12-20
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

/**
 * verifies that applicant score fields convert actual points to integer hundredths.
 * the input contract accepts the generous synthetic objective ceiling, not an official bound.
 */
test("applicant score input uses realistic point ceilings", async function applicantScoreInputUsesRealisticCeilings() {
	const contract = await loadModule(
		new URL("../../lib/client/applicant-contract.ts", import.meta.url),
	);
	const submission = contract.buildApplicantSubmission(
		"scores",
		[],
		["1200.00", "780.25", "715.00", "762.50", "1000.00"],
	);
	assert.deepEqual(submission, {
		year: 2026,
		phase: "scores",
		scores: [120000, 78025, 71500, 76250, 100000],
	});
	assert.equal(
		contract.buildApplicantSubmission(
			"scores",
			[],
			["1200.00", "780.25", "715.00", "762.50", "1000.01"],
		),
		undefined,
	);
	assert.equal(
		contract.buildApplicantSubmission(
			"scores",
			[],
			["1200.01", "780.25", "715.00", "762.50", "1000.00"],
		),
		undefined,
	);
});

/**
 * verifies the server accepts the same points and rejects values beyond each ceiling.
 * source modules are compiled from the real TypeScript files without a database.
 */
test("server score input uses realistic point ceilings", async function serverScoreInputUsesRealisticCeilings() {
	const estimatesUrl = await compileSource(
		new URL("../../lib/server/estimates.ts", import.meta.url),
	);
	const submissionsUrl = await compileSource(
		new URL("../../lib/server/submissions.ts", import.meta.url),
		[["./estimates", estimatesUrl]],
	);
	const submissions = await import(submissionsUrl);
	const config = { years: [2026] };
	const accepted = submissions.parseSubmission(
		{
			year: 2026,
			phase: "scores",
			scores: [120000, 78025, 71500, 76250, 100000],
		},
		config,
	);
	assert.deepEqual(accepted, {
		year: 2026,
		phase: "scores",
		counts: null,
		scores: [120000, 78025, 71500, 76250, 100000],
	});
	assert.equal(
		submissions.parseSubmission(
			{
				year: 2026,
				phase: "scores",
				scores: [120000, 78025, 71500, 76250, 100001],
			},
			config,
		),
		undefined,
	);
	assert.equal(
		submissions.parseSubmission(
			{
				year: 2026,
				phase: "scores",
				scores: [120001, 78025, 71500, 76250, 100000],
			},
			config,
		),
		undefined,
	);
});

test("synthetic v2 points retain the fixture rank order", async function syntheticV2PointsRetainRankOrder() {
	const estimatesUrl = await compileSource(
		new URL("../../lib/server/estimates.ts", import.meta.url),
	);
	const estimates = await import(estimatesUrl);
	const high = estimates.estimateCounts([40, 40, 40, 40]);
	const middle = estimates.estimateCounts([30, 30, 30, 30]);
	const low = estimates.estimateCounts([25, 25, 25, 25]);
	assert.equal(high.calibrationVersion, "demo-synthetic-v2");
	assert.equal(sumMedians(high.areas), 305000);
	assert.equal(sumMedians(middle.areas), 281000);
	assert.equal(sumMedians(low.areas), 268000);
	assert.ok(sumMedians(high.areas) > sumMedians(middle.areas));
	assert.ok(sumMedians(middle.areas) > sumMedians(low.areas));
});

/**
 * totals four synthetic objective medians for rank-order comparisons.
 * @param areas the estimate ranges in subject order
 * @returns the exact sum used before average display
 */
function sumMedians(areas) {
	return areas.reduce((total, area) => total + area.median, 0);
}

/**
 * compiles one project TypeScript source to an importable data module.
 * @param sourceUrl the exact source file to compile
 * @param replacements relative module specifiers and their compiled module urls
 * @returns a data url containing the compiled module
 * @throws when source reading, transpilation, or import rewriting fails
 */
async function compileSource(sourceUrl, replacements = []) {
	const source = await readFile(sourceUrl, "utf8");
	const compiled = ts.transpileModule(source, {
		reportDiagnostics: true,
		compilerOptions: {
			target: ts.ScriptTarget.ES2022,
			module: ts.ModuleKind.ESNext,
		},
	});
	const errors = compiled.diagnostics?.filter(
		(diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error,
	);
	if (errors?.length) {
		throw new Error("TypeScript source transpilation failed");
	}
	let output = compiled.outputText;
	for (const [specifier, moduleUrl] of replacements) {
		const importText = `from "${specifier}"`;
		if (!output.includes(importText)) {
			throw new Error("expected TypeScript import was not emitted");
		}
		output = output.replace(importText, `from "${moduleUrl}"`);
	}
	return `data:text/javascript;base64,${Buffer.from(output).toString("base64")}`;
}

/**
 * loads a compiled project module using its original source path.
 * @param sourceUrl the exact source file to compile and import
 * @returns the module exports from the compiled project source
 * @throws when source reading, transpilation, or module loading fails
 */
async function loadModule(sourceUrl) {
	return import(await compileSource(sourceUrl));
}

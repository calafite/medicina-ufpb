/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-20
 */

/** verifies first-result conversion and invalid-value handling without a browser. */

import assert from "node:assert/strict";
import test from "node:test";
import { buildInitialResult } from "../../components/member-access/form-model.mts";

const allowedYears = [2026, 2027];

/**
 * keeps the first count result separate from any official score fields.
 */
test("initial count result contains only four counts", function countResultStaysSeparate() {
	assert.deepEqual(
		buildInitialResult(
			"2027",
			allowedYears,
			"counts",
			["0", "45", "2", "39"],
			["", "", "", "", ""],
		),
		{
			year: 2027,
			phase: "counts",
			counts: [0, 45, 2, 39],
		},
	);
});

/**
 * converts five official marks to integer hundredths through the essay ceiling.
 */
test("initial official result includes five hundredths scores", function officialResultUsesHundredths() {
	assert.deepEqual(
		buildInitialResult(
			"2026",
			allowedYears,
			"scores",
			["", "", "", ""],
			["720.00", "710.25", "800,5", "900.99", "1000.00"],
		),
		{
			year: 2026,
			phase: "scores",
			scores: [72000, 71025, 80050, 90099, 100000],
		},
	);
});

/**
 * rejects essay scores above the documented integer-hundredths maximum.
 */
test("official result rejects essay above one thousand", function essayScoreHasBound() {
	assert.equal(
		buildInitialResult(
			"2026",
			allowedYears,
			"scores",
			["", "", "", ""],
			["700", "710", "720", "730", "1000.01"],
		),
		undefined,
	);
});

/**
 * rejects a count tuple when any objective area exceeds forty-five.
 */
test("count result rejects an out-of-range area", function countResultRejectsOutOfRange() {
	assert.equal(
		buildInitialResult(
			"2026",
			allowedYears,
			"counts",
			["40", "46", "39", "41"],
			["", "", "", "", ""],
		),
		undefined,
	);
});

/**
 * rejects a year that the parent has not allowed for registration.
 */
test("initial result requires an allowed year", function resultYearMustBeAllowed() {
	assert.equal(
		buildInitialResult(
			"2025",
			allowedYears,
			"counts",
			["40", "42", "39", "41"],
			["", "", "", "", ""],
		),
		undefined,
	);
});

/**
 * rejects an incomplete count tuple.
 */
test("count result requires four areas", function countResultRequiresFourAreas() {
	assert.equal(
		buildInitialResult("2026", allowedYears, "counts", ["40", "42", "39"], []),
		undefined,
	);
});

/**
 * rejects a fractional count instead of rounding it.
 */
test("count result rejects fractional areas", function countResultRejectsFractions() {
	assert.equal(
		buildInitialResult(
			"2026",
			allowedYears,
			"counts",
			["40", "42.5", "39", "41"],
			[],
		),
		undefined,
	);
});

/**
 * rejects an official score with more than two decimal places.
 */
test("official result rejects extra precision", function scoreResultRejectsExtraPrecision() {
	assert.equal(
		buildInitialResult(
			"2026",
			allowedYears,
			"scores",
			[],
			["700", "710", "720", "730", "999.999"],
		),
		undefined,
	);
});

/**
 * rejects an incomplete official score tuple.
 */
test("official result requires five areas", function scoreResultRequiresFiveAreas() {
	assert.equal(
		buildInitialResult(
			"2026",
			allowedYears,
			"scores",
			[],
			["700", "710", "720", "730"],
		),
		undefined,
	);
});

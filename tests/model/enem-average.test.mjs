/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

/** checks the trained average model at its boundaries and across all counts. */

import assert from "node:assert/strict";
import test from "node:test";
import model from "../../lib/model/enem-average.json" with { type: "json" };
import { estimateAverage, isHitCounts } from "../../lib/model/enem-average.mts";

const ESSAYS = [null, 0, 60_000, 100_000];

/** one more hit in any area must never lower the estimate. */
test("estimates never fall as hits rise", function checkMonotonicity() {
	for (const essay of ESSAYS) {
		for (let area = 0; area < 4; area += 1) {
			let previous = -1;
			for (let count = 0; count <= 45; count += 1) {
				const hits = [25, 25, 25, 25];
				hits[area] = count;
				const { pointHundredths } = estimateAverage(hits, essay);
				assert.ok(pointHundredths >= previous, `area ${area}, hits ${count}`);
				previous = pointHundredths;
			}
		}
	}
});

/** the essay is one fifth of the average, so 50 points must move it by 10. */
test("the essay grade has its real weight", function checkEssayWeight() {
	const lower = estimateAverage([30, 30, 30, 30], 85_000);
	const higher = estimateAverage([30, 30, 30, 30], 90_000);
	assert.equal(higher.pointHundredths - lower.pointHundredths, 1_000);
});

/** every range must hold its estimate and stay within possible averages. */
test("ranges contain the estimate", function checkRanges() {
	for (const essay of ESSAYS) {
		for (let count = 0; count <= 45; count += 1) {
			const estimate = estimateAverage([count, count, count, count], essay);
			assert.ok(estimate.lowerHundredths >= 0);
			assert.ok(estimate.lowerHundredths <= estimate.pointHundredths);
			assert.ok(estimate.pointHundredths <= estimate.upperHundredths);
			assert.ok(estimate.upperHundredths <= 100_000);
		}
	}
});

/** a retrained model must not ship if it misses the accuracy target. */
test("unseen years stay within the accuracy target", function checkAccuracy() {
	for (const [year, groups] of Object.entries(model.withEssay.validation)) {
		for (const [name, { mae }] of Object.entries(groups)) {
			assert.ok(mae <= 15, `${year} ${name}: ${mae}`);
		}
	}
});

/** malformed values must be refused instead of producing a number. */
test("invalid input is refused", function checkValidation() {
	const invalid = [
		[46, 0, 0, 0],
		[-1, 0, 0, 0],
		[1.5, 0, 0, 0],
		[1, 2, 3],
		["1", 2, 3, 4],
		null,
	];
	for (const value of invalid) {
		assert.equal(isHitCounts(value), false);
		assert.throws(() => estimateAverage(value, null), RangeError);
	}
	for (const essay of [-1, 100_001, 0.5, "900", undefined]) {
		assert.throws(() => estimateAverage([1, 1, 1, 1], essay), RangeError);
	}
});

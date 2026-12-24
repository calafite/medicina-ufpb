/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

/** checks the trained average model at its boundaries and across all counts. */

import assert from "node:assert/strict";
import test from "node:test";
import { estimateAverage, isHitCounts } from "../../lib/model/enem-average.mts";

/** one more hit in any area must never lower the estimate. */
test("estimates never fall as hits rise", function checkMonotonicity() {
	for (let area = 0; area < 4; area += 1) {
		let previous = -1;
		for (let count = 0; count <= 45; count += 1) {
			const hits = [25, 25, 25, 25];
			hits[area] = count;
			const { pointHundredths } = estimateAverage(hits);
			assert.ok(pointHundredths >= previous, `area ${area}, hits ${count}`);
			previous = pointHundredths;
		}
	}
});

/** every range must hold its estimate and stay within possible averages. */
test("ranges contain the estimate", function checkRanges() {
	for (let count = 0; count <= 45; count += 1) {
		const estimate = estimateAverage([count, count, count, count]);
		assert.ok(estimate.lowerHundredths >= 0);
		assert.ok(estimate.lowerHundredths <= estimate.pointHundredths);
		assert.ok(estimate.pointHundredths <= estimate.upperHundredths);
		assert.ok(estimate.upperHundredths <= 100_000);
	}
});

/** malformed counts must be refused instead of producing a number. */
test("invalid counts are refused", function checkValidation() {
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
		assert.throws(() => estimateAverage(value), RangeError);
	}
});

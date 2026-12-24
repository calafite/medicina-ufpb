/*
 * author: Walter Linhares
 * created: 2026-12-20
 * modified: 2026-12-24
 */

/** builds and validates the first ENEM result for a member registration. */

/** names the single measurement type captured with the first ENEM result. */
export type ResultPhase = "counts" | "scores";

/** stores exactly one first-result measurement for an allowed year. */
export type InitialResult =
	| {
			/** selected ENEM year. */
			year: number;
			/** identifies the count-only result. */
			phase: "counts";
			/** four objective-area counts in display order. */
			counts: [number, number, number, number];
			/** expected essay grade in hundredths, absent when unknown. */
			essay?: number;
	  }
	| {
			/** selected ENEM year. */
			year: number;
			/** identifies the official-score-only result. */
			phase: "scores";
			/** five official scores in display order, including redação. */
			scores: [number, number, number, number, number];
	  };

const maximumCount = 45;
const maximumScoreHundredths = 100000;

/**
 * parses one objective-area count without rounding or accepting fractions.
 * @param value count text entered in the form.
 * @returns an integer from zero through forty-five, or undefined when invalid.
 */
function parseCount(value: string): number | undefined {
	const normalizedValue = value.trim();

	if (!/^\d{1,2}$/.test(normalizedValue)) {
		return undefined;
	}

	const count = Number(normalizedValue);
	return Number.isSafeInteger(count) && count <= maximumCount
		? count
		: undefined;
}

/**
 * parses an official score as integer hundredths using a decimal comma or point.
 * @param value score text entered in the form.
 * @returns an integer through 100000, or undefined when invalid or out of range.
 */
function parseScore(value: string): number | undefined {
	const normalizedValue = value.trim().replace(",", ".");

	if (!/^\d{1,4}(?:\.\d{1,2})?$/.test(normalizedValue)) {
		return undefined;
	}

	const [wholeText, fractionText = ""] = normalizedValue.split(".");
	const hundredths =
		Number(wholeText) * 100 + Number(fractionText.padEnd(2, "0"));

	return Number.isSafeInteger(hundredths) &&
		hundredths <= maximumScoreHundredths
		? hundredths
		: undefined;
}

/** holds usable model inputs typed by an applicant. */
export type CountInput = {
	/** four objective-area counts in display order. */
	counts: [number, number, number, number];
	/** expected essay grade in hundredths, absent when left blank. */
	essay?: number;
};

/**
 * reads four counts and an optional expected essay grade.
 * a filled but invalid essay refuses the whole input instead of being ignored.
 * @param values four count strings followed by the essay string.
 * @returns model inputs, or undefined when any filled value is invalid.
 */
export function parseCountInput(
	values: readonly string[],
): CountInput | undefined {
	if (values.length !== 5) return undefined;
	const [languages, humanities, nature, mathematics] = values
		.slice(0, 4)
		.map(parseCount);
	if (
		languages === undefined ||
		humanities === undefined ||
		nature === undefined ||
		mathematics === undefined
	) {
		return undefined;
	}
	const counts: CountInput["counts"] = [
		languages,
		humanities,
		nature,
		mathematics,
	];
	const essayText = values[4]?.trim() ?? "";
	if (essayText === "") return { counts };
	const essay = parseScore(essayText);
	return essay === undefined ? undefined : { counts, essay };
}

/**
 * creates the selected first-result payload without mixing counts and scores.
 * validates the year, requires four counts with an optional essay, or five scores, and converts
 * official decimal values to integer hundredths without rounding.
 * @param yearValue selected year text from the form.
 * @param allowedYears years supplied by the parent integration.
 * @param phase selected result type.
 * @param countValues four count strings followed by the expected essay.
 * @param scoreValues five official score strings, ending with redação.
 * @returns the selected result, or undefined when any selected value is invalid.
 */
export function buildInitialResult(
	yearValue: string,
	allowedYears: readonly number[],
	phase: ResultPhase,
	countValues: readonly string[],
	scoreValues: readonly string[],
): InitialResult | undefined {
	if (!/^\d{4}$/.test(yearValue)) {
		return undefined;
	}

	const year = Number(yearValue);
	if (!Number.isSafeInteger(year) || !allowedYears.includes(year)) {
		return undefined;
	}

	if (phase === "counts") {
		const input = parseCountInput(countValues);
		return input ? { year, phase, ...input } : undefined;
	}

	if (phase === "scores") {
		if (scoreValues.length !== 5) {
			return undefined;
		}

		const [
			languageScore,
			humanitiesScore,
			natureScore,
			mathematicsScore,
			essayScore,
		] = scoreValues.map(parseScore);
		if (
			languageScore === undefined ||
			humanitiesScore === undefined ||
			natureScore === undefined ||
			mathematicsScore === undefined ||
			essayScore === undefined
		) {
			return undefined;
		}

		return {
			year,
			phase,
			scores: [
				languageScore,
				humanitiesScore,
				natureScore,
				mathematicsScore,
				essayScore,
			],
		};
	}

	return undefined;
}

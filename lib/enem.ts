/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

/** shares ENEM labels, the UFPB cutoff, and number formatting. */

/** objective areas in the order used by the model and the forms. */
export const AREAS = [
	"Linguagens",
	"Humanas",
	"Natureza",
	"Matemática",
] as const;

/** official grades in the order used by the server. */
export const GRADES = [...AREAS, "Redação"] as const;

/** last regular-call cutoff for Medicina UFPB in open competition. */
export const CUTOFF = { edition: "SiSU 2026", hundredths: 80_480 } as const;

const POINTS = new Intl.NumberFormat("pt-BR", {
	minimumFractionDigits: 2,
	maximumFractionDigits: 2,
});

/**
 * formats hundredths as Brazilian points.
 * @param hundredths integer hundredths of a point.
 * @returns text such as 804,80.
 */
export function formatPoints(hundredths: number): string {
	return POINTS.format(hundredths / 100);
}

/**
 * formats a range without decimals, since the estimate is not that precise.
 * @param range lower and upper bounds in hundredths.
 * @returns text such as 718 e 773.
 */
export function formatRange(range: readonly [number, number]): string {
	return `${Math.round(range[0] / 100)} e ${Math.round(range[1] / 100)}`;
}

/**
 * states the distance to the last cutoff in plain words.
 * @param hundredths average to compare.
 * @returns one short sentence fragment.
 */
export function describeGap(hundredths: number): string {
	const gap = hundredths - CUTOFF.hundredths;
	if (gap === 0) return "exatamente no último corte";
	const side = gap > 0 ? "acima" : "abaixo";
	return `${formatPoints(Math.abs(gap))} ${side} do último corte`;
}

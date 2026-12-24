/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

import type { NumberField } from "../lib/enem";

/** describes one group of equally sized number fields. */
type NumberFieldsProps = {
	/** field descriptions in display order. */
	fields: readonly NumberField[];
	/** current text of every field. */
	values: readonly string[];
	/** receives the complete next list of values. */
	onChange: (values: string[]) => void;
};

/**
 * renders one labeled field per subject.
 * @param props field descriptions, values, and change handler.
 * @returns the group of fields.
 */
export default function NumberFields(props: NumberFieldsProps) {
	const { fields, values, onChange } = props;
	return (
		<div className="number-fields">
			{fields.map(({ label, unit, inputMode, isOptional }, position) => (
				<label key={label}>
					<span>{label}</span>
					<span className="number-box">
						<input
							autoComplete="off"
							inputMode={inputMode}
							maxLength={inputMode === "numeric" ? 2 : 7}
							onChange={(event) =>
								onChange(values.with(position, event.currentTarget.value))
							}
							required={!isOptional}
							value={values[position]}
						/>
						<small>{unit}</small>
					</span>
				</label>
			))}
		</div>
	);
}

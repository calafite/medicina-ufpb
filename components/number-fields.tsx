/*
 * author: Walter Linhares
 * created: 2026-12-24
 * modified: 2026-12-24
 */

/** describes one group of equally sized number fields. */
type NumberFieldsProps = {
	/** visible labels, one per field. */
	labels: readonly string[];
	/** current text of every field. */
	values: readonly string[];
	/** short unit shown after each field. */
	unit: string;
	/** keyboard shown on phones. */
	inputMode: "numeric" | "decimal";
	/** receives the complete next list of values. */
	onChange: (values: string[]) => void;
};

/**
 * renders one labeled field per subject.
 * @param props labels, values, unit, keyboard, and change handler.
 * @returns the group of fields.
 */
export default function NumberFields(props: NumberFieldsProps) {
	const { labels, values, unit, inputMode, onChange } = props;
	return (
		<div className="number-fields">
			{labels.map((label, position) => (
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
							required
							value={values[position]}
						/>
						<small>{unit}</small>
					</span>
				</label>
			))}
		</div>
	);
}

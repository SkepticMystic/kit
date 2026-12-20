/** Deterministic formatting (no Intl/locale or timezone dependence) */
/** @param {Date} d */
export function format_date(d) {
	return d.toISOString().slice(0, 10);
}

/** @param {number} cents */
export function format_money(cents) {
	return `R ${(cents / 100).toFixed(2)}`;
}

export function diff_search_params(old_url, new_url) {
	if (!old_url) return new Set(new_url.searchParams.keys());

	const changed = new Set([...old_url.searchParams.keys(), ...new_url.searchParams.keys()]);

	for (const key of changed) {
		const old_values = old_url.searchParams.getAll(key).sort();
		const new_values = new_url.searchParams.getAll(key).sort();

		if (
			old_values.length === new_values.length &&
			old_values.every((value, i) => value === new_values[i])
		) {
			changed.delete(key);
		}
	}

	return changed;
}

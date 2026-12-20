import { query } from '$app/server';
import { get_stats as load_stats } from '#lib/server/data.js';

export const get_stats = query(async () => {
	return load_stats();
});

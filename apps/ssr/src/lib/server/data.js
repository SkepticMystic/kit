// Deterministic fake data: a seeded PRNG, fixed epoch. Generated once and cached (like a warm
// cache in front of a DB), so a request's work is kit's (load plumbing, devalue serialization,
// rendering) rather than the fake-data generator's. The objects are never mutated.
const cache = new Map();
/** @template T @param {string} key @param {() => T} make @returns {T} */
const cached = (key, make) => {
	let v = cache.get(key);
	if (v === undefined) cache.set(key, (v = make()));
	return v;
};

const EPOCH = Date.UTC(2026, 0, 1);
const WORDS = 'alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima mike november oscar papa quebec romeo sierra tango uniform victor whiskey xray yankee zulu'.split(' ');
const STATUSES = ['open', 'pending', 'closed', 'archived'];

/** @param {number} seed */
function rng(seed) {
	let s = seed >>> 0 || 1;
	return () => {
		s ^= s << 13;
		s ^= s >>> 17;
		s ^= s << 5;
		return (s >>> 0) / 4294967296;
	};
}

/** @param {() => number} r @param {number} n */
function words(r, n) {
	let out = [];
	for (let i = 0; i < n; i++) out.push(WORDS[Math.floor(r() * WORDS.length)]);
	return out.join(' ');
}

/** @param {() => number} r */
function uuid(r) {
	const h = () => Math.floor(r() * 16).toString(16);
	let s = '';
	for (let i = 0; i < 32; i++) s += h();
	return `${s.slice(0, 8)}-${s.slice(8, 12)}-4${s.slice(13, 16)}-a${s.slice(17, 20)}-${s.slice(20)}`;
}

/** ~200 nested items with Dates, as a list page's server load would return */
export function list_items(n = 200, seed = 42) {
	return cached(`items:${n}:${seed}`, () => make_items(n, seed));
}

function make_items(n, seed) {
	const r = rng(seed);
	const items = [];
	for (let i = 0; i < n; i++) {
		const created = new Date(EPOCH + Math.floor(r() * 3e10));
		items.push({
			id: uuid(r),
			ref: `IT-${1000 + i}`,
			title: words(r, 4),
			status: STATUSES[i % STATUSES.length],
			price: Math.floor(r() * 1e6),
			created,
			updated: new Date(created.getTime() + Math.floor(r() * 1e9)),
			owner: { id: uuid(r), name: words(r, 2), email: `user${i}@example.com` },
			tags: [words(r, 1), words(r, 1), words(r, 1)],
			metrics: { views: Math.floor(r() * 1e5), clicks: Math.floor(r() * 1e4), ratio: Math.round(r() * 1000) / 1000 },
			note: i % 7 === 0 ? null : words(r, 8)
		});
	}
	return items;
}

/** @param {string} slug */
export function get_post(slug) {
	return cached(`post:${slug}`, () => make_post(slug));
}

/** @param {string} slug */
function make_post(slug) {
	let seed = 0;
	for (let i = 0; i < slug.length; i++) seed = (seed * 31 + slug.charCodeAt(i)) | 0;
	const r = rng(seed);
	return {
		slug,
		title: words(r, 6),
		published: new Date(EPOCH + Math.floor(r() * 3e10)).toISOString(),
		author: { name: words(r, 2), handle: `@${words(r, 1)}` },
		body: Array.from({ length: 8 }, () => words(r, 40)),
		related: Array.from({ length: 5 }, (_, i) => ({ slug: `${slug}-${i}`, title: words(r, 5) }))
	};
}

export function get_stats() {
	return cached('stats', make_stats);
}

function make_stats() {
	const r = rng(7);
	return Array.from({ length: 12 }, (_, i) => ({ label: `metric-${i}`, value: Math.floor(r() * 1e4), delta: Math.round((r() - 0.5) * 1000) / 10 }));
}

/** @param {number} n */
export function slow_items(n) {
	return cached(`slow:${n}`, () => make_slow(n));
}

/** @param {number} n */
function make_slow(n) {
	const r = rng(99);
	return Array.from({ length: n }, (_, i) => ({ id: i, label: words(r, 3), at: new Date(EPOCH + i * 3600e3) }));
}

export { uuid, rng };

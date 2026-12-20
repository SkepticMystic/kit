# RESULTS m-4: sync and build work (base vs 10 perf branches)

Base f9d091c46 (upstream main). Node v26.15.1, pnpm 12.21.0, 4 cores, quiet machine, runs pinned with `taskset`.
Nothing was changed on any branch; the branches' own code ran unmodified (instrumentation is a Node
module-load hook, `bench/instr.mjs`, that rewrites source in memory only).

## Fixture

`apps/ssr` of `origin/bench/perf-harness`, enlarged (`enlarge.mjs`, `add-big.mjs`, see README.md):
310 `.svelte` components (was 139), 173 routes (166 pages/endpoints), param matchers
(`[org=lowercase]`, `[member=uuid]`, `[[year=numeric]]`), 6 `.ts` route modules, no service worker, a user
`tsconfig.json` (`include: src, test, *`), 3 prerendered pages of 46/57/68 KB (1,627/2,027/2,427 comments).
49 route modules are statically analysed per full pass; 244 server chunks, 173 server entries.
The claims were measured on a ~3x larger app (935 components, 247 routes), so absolute counts are smaller here.

## Method

- One kit checkout (`wt/cur`) is switched with `git checkout --detach` between variants, so the absolute path in the
  generated files is the same for every variant (with one worktree per branch, `.svelte-kit/generated/**/nodes/3.js`
  embeds the worktree path and differs; that first attempt is discarded, see "Discarded runs").
- Counts (`node:fs` wrapped, `String#split/slice/startsWith`, `Set#add`, `Array#find`, oxc/TS parse counters) are taken
  in "count" runs. Allocation (V8 `total_allocated_bytes`) and CPU (`process.cpuUsage`) are taken in separate
  "alloc" runs without any wrapper on globals.
- Every number has an A/A control: `base2` is base again, in the same rotation. The spread is min-max over processes.
- `total_allocated_bytes` is lumpy (it moves in allocation-buffer-sized steps and with JIT state), so small
  windows are noisy: a single window varies by roughly +-5% to +-15% between identical processes. Therefore:
  exact counts are the evidence for the fs/parse branches, and for the small functions allocation and CPU come
  from replays (20 passes per window) on inputs captured from a real build.
- Samples: sync/dev events 5 processes x (count+alloc) per variant, 6 windows after the first; builds 4 x (count+alloc);
  replays 5 x (count+alloc); sort 6 x (count+alloc); lazy-typescript 15 fresh processes per variant, rotating order;
  real dev server 2 x (count+alloc).
- Output identity: sha1 of every file in `.svelte-kit` and `node_modules/$app` (tsconfig).
  After the first sync, after warm syncs, after each of 4 dev-style `sync.update` series (page.svelte, group layout.svelte,
  page.server.js, page.js) and after turning a page option on and off: 8 digests, identical for all 10 branches and
  base2 in all 5 processes. After a full `vite build` (1,350 files: server and client output, prerendered pages,
  generated types): one digest for all 96 builds (12 variants x 8). The returned values of `list_features`
  (also with 1 and ~22 tracked chunks), `find_server_assets` (also with assets injected into every 5th chunk),
  `crawl` and `sort_routes` (natural order + 3 seeded shuffles) have identical hashes for every variant.

## Table

| branch (sha) | operation | base | branch | A/A (base2 vs base) | outputs identical | agrees with claim |
|---|---|---|---|---|---|---|
| params-import-lazy (00d37c584) | one warm `sync.create`, `node:fs` calls | existsSync 583, readdirSync 969, statSync 1,272 (total 3,423) | 357, 856, 1,159 (total 2,971): -452 calls (-13%) | 0 difference, same count in all 5 processes | yes | yes. Claim -840 (-17%, 256 calls, 46 with a matcher). Here 113 calls skip the lookup, 4 fs calls each |
| | alloc of that sync.create | 19.0 MB (16.5-27.0) | 19.3 MB (14.9-20.4) | -5.4% | | can't resolve: below the noise |
| remove-empty-dirs-dirent (fd560c466) | one warm `sync.create`, statSync | 1,272 | 851: -421 (-33%); total fs calls 3,423 -> 3,002 (-12%) | 0 difference | yes | yes. Claim -550 for 550 entries. Here `.svelte-kit/types` holds 423 entries, 421 stat calls fewer. readdirSync unchanged |
| | alloc | 19.0 MB | 17.8 MB (-6.3%) | -5.4% | | can't resolve |
| sort-routes-split-once (a0ef50af4) | `sort_routes` on 173 routes, 4 sorts per pass: `String#split` | 6,704 (1,676 per sort) | 692 (173 per sort) | 0 difference | yes (same order, 4 inputs) | yes, in proportion. Claim 2,298 -> 247 (247 routes) |
| | alloc per pass (replay) | 5.94 MB (5.94-5.95) | 0.92 MB (0.92-0.94): -84.5% | +0.1% | | yes. Claim 2.3-2.8 -> 0.5-0.7 MB per sort; here 1.49 -> 0.23 MB per sort |
| | CPU per pass | 4.47 ms (4.26-4.68) | 1.21 ms (1.09-1.82): -72.8% | +1.6% | | (no claim) |
| | whole `create_manifest_data`: splits / alloc | 3,305 / 5.71 MB | 2,574 (-731) / 5.74 MB | 0 / +5.2% | yes | splits yes; the claimed ~1.5 MB of 17 MB cannot be seen in one window here (expected ~1 MB of 5.7 MB, inside the +-5% noise) |
| list-features-no-tracked (2ddaadb8d) | `list_features`, real build (167 calls; `tracked_features` is empty here, as in the claim) chunk visits (`Set#add`) / `routes.find` calls | 1,025 / 167 | 0 / 0 | 0 difference | yes (build tree identical) | sign yes. Claim 45,242 visits -> 0 on 1,314 chunks; here 6 visits per route on 244 chunks, so the absolute saving is ~40x smaller |
| | alloc per pass over 167 routes (replay) | 0.14 MB (0.14-0.15) | 0.05 MB (= empty-window floor): -63% | +0.2% | | yes (claim 9.2-10.3 MB -> ~0 on 244 routes) |
| | CPU per pass | 0.24 ms | 0.01 ms | +1.2% | | (no claim) |
| | with tracked chunks (1 chunk / 22 chunks) | 0.15 MB / 0.15 MB | 0.16 MB (+7.9%) / 0.19 MB (+28.7%) | +0.2% / +1.8% | yes (same features for every route) | partly: "nothing changes" is true for the result; the early check `Object.keys(tracked_features).length` allocates one array per call (+0.01 / +0.04 MB per 167 routes). Negligible but not zero |
| | whole `vite build`, alloc (3 threads) | 2,932 MB (2,881-2,978) | 2,929 MB (-0.1%) | -1.0% | yes | can't resolve: the function is ~20 MB (<1%) of the build here |
| crawl-startswith (3813d2bf5) | `crawl` of 3 prerendered pages per pass: `String#slice` calls | 47,524 | 20,674 (-56.5%) plus 26,850 `startsWith` | 0 difference | yes (ids, hrefs, invalid) | yes. Claim 6,733 -> 4,047 (-40%) for one 45 KB page with 608 comments; these pages have more comments per KB. The slice counts are the same inside the real prerender (3 calls) |
| | alloc per pass (replay) | 3.23 MB (3.22-3.23) | 2.58 MB (2.58): -20.0% | -0.0% | | yes (claim -9%, 721-727 -> 657-660 KB) |
| | CPU per pass | 4.74 ms (4.72-4.93) | 4.64 ms (4.48-4.91): -2.0% | -0.4% | | (no claim); not significant |
| sync-skip-component-update (061df1d32) | save `+page.svelte`: `sync.update` oxc parses / TS parses / readFileSync / statSync | 49 / 0 / 78 / 4 | 0 / 0 / 0 / 0 | 49 / 0 / 78 / 4 | yes (digests after the saves; module saves identical too) | yes (claim 163 oxc + 1 TS -> 0; fewer route modules here) |
| | alloc / CPU, `+page.svelte` | 2.04 MB (1.99-2.05) / 3.2 ms | 0.19 MB (empty-window floor 0.1-0.2) / 0.0 ms | +3.7% / -2.4% | | yes (claim 9.6 MB -> 0, 23 ms -> 0) |
| | save `+layout.svelte` of the `(app)` group: oxc / TS parses / readFileSync | 49 / 31 / 110 | 0 / 0 / 0 | same as base | yes | yes (claim 163 oxc + 127 TS -> 0) |
| | alloc / CPU, layout | 7.3 MB (4.9-10.8) / 8.6 ms | 0.11 MB / 0.0 ms | -16.8% / -3.4% (alloc spread is large) | | yes (claim 19.3 MB -> 0) |
| | module saves (`+page.server.js`, `+page.js`) | 49 oxc parses, 80 reads | same | | yes | unchanged as intended. (One process showed 12 ms CPU for a `+page.server.js` save: an outlier, min-max 4.7-12.2, counts equal base) |
| | real `vite dev` server, saving `+page.svelte` / layout | 49 parses, 78 reads / 49+31 parses, 110 reads | 0 / 0 | same as base | n/a | confirmed in the real watcher path. The remaining 0.78 MB per save is Vite's own change handling (idle window 0.12 MB) |
| page-options-cache (594b52173) | save `+page.svelte`: oxc parses | 49 | 0 (fs reads unchanged: 78) | 49 | yes | yes (claim 163 -> 0) |
| | alloc / CPU, `+page.svelte` | 2.04 MB / 3.2 ms | 1.49 MB (-27%) / 1.4 ms (-55%) | +3.7% / -2.4% | | yes (claim 9.6 -> 2.6 MB) |
| | save `+page.server.js` / `+page.js`: oxc parses | 49 / 49 | 1 / 1 | 49 / 49 | yes (also with page option toggled on and off) | yes (claim 163 -> 1) |
| | alloc / CPU, `+page.server.js` | 2.27 MB / 3.9 ms | 1.75 MB (-23%) / 2.0 ms (-47%) | +7.2% / -0.2% | | yes (claim 9.7 -> 2.8 MB; 29 -> 6 ms) |
| | alloc / CPU, `+page.js` | 2.09 MB / 3.2 ms | 1.43 MB (-31%) / 1.8 ms (-45%) | +1.2% / 0.0% | | yes |
| | save group `+layout.svelte` | 49 oxc / 31 TS / 7.3 MB / 8.6 ms | 0 oxc / 31 TS / 6.8 MB (-7%, in noise) / 6.9 ms (-20%) | | yes | yes for parses. The TS parses of `write_types` dominate and are untouched, as in the claim (19.3 -> 12.3 MB) |
| | second `create_manifest_data` in a process | 49 oxc parses, 5.71 MB, 9.3 ms | 0 parses, 5.24 MB (-8%), 9.2 ms | alloc +5.2% | yes | parses yes (claim 163 -> 0); alloc/CPU not resolved in one window here |
| | real `vite dev` server, `+page.js` save | 49 parses | 1 | same as base | n/a | confirmed |
| lazy-typescript (f2c2a8dcc) | fresh process: `import('@sveltejs/kit/vite')`, no compile cache (n=15) | 133.9 MiB (125.7-140.0), 541 ms CPU (min 476) | 117.0 MiB (110.9-125.5): -12.7%; 341 ms (min 301): -37.1% | alloc +0.4%, CPU +0.5% | yes (types, tsconfig, 1,350-file build tree) | yes. Claim -21 MiB / 605 -> 388 ms (-36%); here -17 MiB / -37%. TypeScript loaded: base yes, branch no (module-load hook) |
| | same, compile cache on (n=15) | 128.2 MiB (120.9-134.1), 394 ms | 110.6 MiB: -13.7%; 268 ms: -32.0% | -0.7% / +1.1% | | yes (claim -22.5 MiB, 528 -> 370 ms) |
| | `vite preview` start + close, compile cache on (n=15) | 96.3 MiB (92.6-104.9), 424 ms | 88.6 MiB: -7.9%; 263 ms: -38.0% | +1.0% / +1.0% | | sign and CPU agree; alloc saving (-7.7 MiB) is half the claimed -15.5 MiB (here preview allocates less in all, 96 vs 155 MiB, with a smaller app) |
| | `svelte-kit sync` path: first load + sync (`first.load_config`) | 185.8 MB (182.4-189.4), 624 ms | 187.7 MB (+1.0%), 633 ms (+1.4%) | -0.3% / +0.1% | yes | as the claim says: processes that sync load TypeScript as before, just later (no saving expected) |
| tsconfig-validate-cheaper (7fea6a9a2) | first sync in a process (config load + first `write_tsconfig`), `readdirSync` | 1,385 | 1,179: -206 (-14.9%); `statSync` unchanged 1,374 | 0 difference | yes | sign yes; claim -676 readdirSync (2,398 -> 1,722) on 2,253 included files; here `include` reaches fewer directories. statSync unchanged as in the claim (2,012 -> 1,969: ~-2%) |
| | alloc of that first sync | 185.8 MB (182.4-189.4) | 175.9 MB (167.8-182.8): -5.4% (-9.9 MB) | -0.3% | | yes (claim 61.9 -> 48.9 MB, -13 MB) |
| | CPU | 624 ms (602-655) | 611 ms (587-633): -2.1% | +0.1% | | consistent in sign, within the spread (claim -17% on an app with 10x more listed files) |
| server-assets-shared-walk (c1e708666) | `find_server_assets` replayed on the build's 4 calls (244 chunks, 173 entries): `find_deps` calls / `resolve_symlinks` (chunk visits) | 310 / 744 per pass | 0 / 350 (-53%) | 0 difference | yes (also with assets injected: 18-19 assets per call, same order) | sign yes, proportion no. Claim 148,137 visits -> 853 (-99.4%) for 1,315 chunks / 320 entries; here the server graph is shallow (0.76 visits per chunk per call before, 0.36 after), so the saving is much smaller |
| | alloc per pass (4 calls) | 1.13 MB (1.12-1.14) | 0.63 MB: -44.1% (with injected assets 1.45 -> 0.65 MB: -55.3%) | 0.0% | | sign yes, claim 76.9 -> 1.2 MB per call (-98%) not reproduced at this graph shape |
| | CPU per pass | 0.74 ms (0.68-0.75) | 0.44 ms (0.34-0.47): -40.8% (injected: 1.11 -> 0.48 ms, -56.5%) | -6.5% / -0.4% | | sign yes (claim 62.5 -> 1.6 ms) |
| | whole `vite build`, alloc (main + 2 workers) | 2,932 MB (2,881-2,978), main 1,452 MB | 2,945 MB (+0.4%), main 1,468 MB (+1.1%) | sum -1.0%, main -0.9% | yes (1,350 files, 96 of 96 builds) | can't be measured here: the function is ~3 MB of ~2,900 MB. Claim 420 -> 108 MB of kit's sampled allocation is not reproducible without a graph like theirs |

Whole-build summary (no branch is distinguishable from the A/A; 4 builds each, alloc summed over main thread and the 2 worker threads):
base 2,932 MB (2,881-2,978); base2 -1.0%; params-import-lazy -1.8%; remove-empty-dirs-dirent -0.5%; sort-routes-split-once -1.1%;
list-features-no-tracked -0.1%; crawl-startswith +0.7%; sync-skip-component-update -0.4%; page-options-cache -0.5%;
lazy-typescript -1.1%; tsconfig-validate-cheaper -0.9%; server-assets-shared-walk +0.4%. Process CPU of a build 5.4 s, spread 5.2-6.8 s.
(`sync-skip-component-update` and `page-options-cache` are dev-only and are expected to show nothing in a build; `page-options-cache` says so itself.)

## What disagreed or could not be measured

1. **server-assets-shared-walk**: sign agrees, size does not. -53% chunk visits / -44% alloc / -41% CPU per call here, vs the claimed -99% / -98% / -97%. The fixture's server chunk graph is almost flat; the claim needs a graph where entries share deep chains (112 visits per chunk before). No whole-build effect is visible (function = 0.1% of the build's allocation here). Output identical in the real build and on injected-assets graphs.
2. **list-features-no-tracked** with tracked features: result identical, but +0.01 MB (one tracked chunk) to +0.04 MB (22 tracked chunks) more allocation per 167 routes from `Object.keys(tracked_features)` on every call. Not a regression in practice. Hoisting that check out of the per-route call would remove it (suggestion only; the branch is unchanged).
3. **lazy-typescript** `vite preview`: alloc saving -7.7 MiB vs claimed -15.5 MiB (CPU -38% vs claimed -27%); both signs agree. Sync/dev/build paths load TypeScript as before (confirmed: no change in the sync path).
4. Alloc per window is too noisy to confirm the claimed alloc deltas of params-import-lazy, remove-empty-dirs-dirent and the whole `create_manifest_data` change for sort-routes-split-once (A/A for a single sync.create window is -5.4%, max/min spread 16-27 MB). For these the exact fs call and split counts agree with the claims and are the evidence.
5. Not tested: the two edge cases that `sync-skip-component-update` lists (deleted route module just before a component save; hand-deleted `$types.d.ts` no longer recreated on a component save). Type declaration output after the module-save series is identical to base.
6. Service-worker validation path of tsconfig-validate-cheaper (a service worker present) is not covered: the task fixture has none.
7. `page-options-cache`: the cache costs memory for route module text in a long dev session (claim ~0.5 MB for the 935-component app); not measured.

## Discarded runs (kept out of the branch)

- First sync/build attempt used one worktree per variant; `.svelte-kit/generated/**/client/nodes/3.js` contains the relative path of the kit checkout (`../../wt/<variant>/packages/kit/...`), so digests differed for path reasons only. Re-run with one switched checkout.
- First sync attempt measured `first.*` windows after the Vite config load, which had already done the first sync (the kit plugin's config hook syncs); so `first.load_config` is the true first sync in a process. Re-run.
- First lazy-typescript run had broken symlinks (`use-keep.sh`), 0 samples; re-run.

## Files

- `bench/instr.mjs` preload (counters, accumulators, module-load patches); `drive-*.mjs` drivers; `run-*.sh` runners; `analyze-*.py`.
- `use.sh`, `use-keep.sh` (switch kit variant); `enlarge.mjs`, `add-big.mjs` (fixture).
- `fixture/tsconfig.json`, `fixture/app.html` (the two fixture files changed by hand: tsconfig added, nonce removed from the template for prerendering).
- `logs/*.jsonl` raw per-process records; `logs/analysis-*.txt` analysis output; `logs/*/tree.txt` sha1 per file.

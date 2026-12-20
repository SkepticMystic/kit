# kit perf harness (SSR + function-level)

Measurement tools for the `perf/*` and `fix/*` branches on this fork. Expected layout: a clone of
sveltejs/kit at `<dir>/kit` (pnpm-installed), this branch checked out at `<dir>/kit-bench`, and
branch worktrees at `<dir>/kit-wt/<name>`. Override the base checkout with `KIT_REPO=/path/to/kit`.
Measure work (V8 bytes allocated, counts) first; CPU only as paired A/B with an A/A control.

---

# kit-bench: SSR request path harness

Measures what SvelteKit's **server runtime** costs per request (`server.respond(request)` of a
production build), plus the dev server's per-request work and single kit functions, for one kit
checkout against another. Method: `CONVENTIONS.md`. Work, not wall time: V8 bytes allocated per
request (a count, independent of machine load), mutator time (wall minus GC pauses) paired ABBA
between two isolates on one pinned core, repeated over fresh isolates, with an A/A control. CPU
and allocation profiles are attribution only.

**Where the time and allocation go at base, per request type: `out/ssr-profile-base.md`.**

## Baseline and A/A control

`base` and `base2` are two builds of `kit` @ f9d091c46 (kit 3.5.3; server output
byte-identical). Commands: `out/logs/session4.sh` (ssr-pair both orders, ssr-alloc),
`out/logs/session5.sh` (fn-pair), `out/logs/session2.sh` (dev-req). Node v26.15.1.

### SSR, per request type (`ssr-pair base base2` and `ssr-pair base2 base`, 6 isolates per variant each)

Alloc = median over both runs' clean windows (60 per variant). Mutator ms: min over both runs and
the median of the two runs' medians — absolute ms depend on the machine's load during the run (this
one was loaded: e.g. `home` min 0.217 ms here, 0.159 ms in a quieter `ssr-alloc` run); only the
paired ratios are comparable. A/A columns: base2/base for run 1 / run 2 (run 2 inverted so both
read base2/base); paired = median over 900 adjacent pairs with run 1's IQR; per-generation = range
of the 12 per-isolate-pair median ratios.

| type | status, bytes | alloc KB/req | mutator min ms | median ms | A/A alloc | A/A median | A/A paired [IQR] | A/A per-generation medians |
|---|---|--:|--:|--:|--:|--:|--:|--:|
| home | 200, 3.2 KB | 172.7 | 0.217 | 0.329 | -0.5% / +0.3% | +1.3% / +0.5% | +2.7% [-10.5%, +15.5%] / +0.6% | -2.4%..+6.6% |
| items | 200, 173.2 KB | 2797.3 | 2.042 | 2.746 | +0.0% / -0.1% | +0.8% / +3.8% | +0.4% [-8.8%, +9.9%] / +4.9% | -7.6%..+7.7% |
| items-data | 200, 102.6 KB | 1815.2 | 1.481 | 1.941 | +0.0% / +0.1% | +0.1% / +2.3% | -0.1% [-8.8%, +9.7%] / +3.3% | -2.8%..+4.0% |
| blog | 200, 8.3 KB | 270.6 | 0.418 | 0.605 | -0.7% / -1.0% | +0.5% / +1.0% | +2.2% [-10.8%, +15.3%] / +0.6% | -4.2%..+5.5% |
| api-items | 200, 8.8 KB | 60.3 | 0.153 | 0.213 | -0.2% / +0.8% | -2.2% / +0.3% | +0.2% [-10.3%, +13.0%] / +2.9% | -7.3%..+5.8% |
| api-small | 200, <1 KB | 48.0 | 0.082 | 0.128 | -1.0% / +0.0% | +1.6% / -0.0% | +1.9% [-11.8%, +17.7%] / -0.3% | -6.1%..+9.9% |
| action | 200, 3.4 KB | 212.0 | 0.307 | 0.474 | -3.2% / +0.8% | -0.8% / +0.8% | +2.2% [-11.8%, +16.9%] / +0.9% | -3.6%..+5.2% |
| action-enh | 400, 0.1 KB | 66.9 | 0.135 | 0.209 | -1.0% / -0.2% | +0.5% / +0.4% | +2.1% [-10.5%, +16.5%] / +0.6% | -3.8%..+7.1% |
| redirect | 307, <1 KB | 92.9 | 0.155 | 0.220 | -1.5% / -0.2% | -0.8% / -0.6% | -1.4% [-10.7%, +12.2%] / +0.1% | -7.1%..+7.1% |
| not-found | 404, 2.9 KB | 159.4 | 0.244 | 0.356 | +3.1% / -0.4% | -0.1% / -0.8% | +1.7% [-11.1%, +14.4%] / -1.1% | -3.4%..+5.8% |
| cookies | 200, 3.1 KB | 190.3 | 0.283 | 0.411 | +1.2% / -0.4% | +0.5% / -0.4% | +1.4% [-10.2%, +14.2%] / -0.9% | -4.1%..+6.5% |
| stream | 200, 7.0 KB | 287.0 | 0.383 | 0.570 | +1.0% / -0.8% | -0.4% / -3.3% | +0.9% [-11.9%, +15.7%] / -1.6% | -7.0%..+3.5% |
| remote-ssr | 200, 4.2 KB | 206.0 | 0.292 | 0.423 | -1.8% / -0.3% | -0.4% / -1.4% | +0.2% [-11.0%, +13.3%] / -1.0% | -5.3%..+4.1% |
| remote-query | 200, 0.9 KB | 91.4 | 0.140 | 0.197 | -1.2% / -0.2% | +0.1% / -1.0% | +0.1% [-11.6%, +14.9%] / -0.7% | -5.2%..+4.7% |
| gen-member | 200, 4.4 KB | 274.3 | 0.337 | 0.487 | -2.4% / +2.8% | +0.2% / -0.7% | +0.6% [-11.0%, +13.5%] / -0.3% | -4.2%..+3.7% |
| gen-rest | 200, 3.6 KB | 206.5 | 0.278 | 0.398 | -1.0% / -0.7% | +1.6% / -0.1% | +1.6% [-10.3%, +14.5%] / -0.3% | -3.8%..+5.0% |
| gen-static | 200, 3.3 KB | 195.9 | 0.253 | 0.377 | -0.2% / -0.1% | +1.5% / -0.8% | +2.4% [-10.7%, +15.9%] / -0.2% | -4.8%..+2.7% |

A/A summary (geometric mean over the 17 types, base2/base, run 1 / run 2):

| metric | gmean A/A | worst single type | read a B/A result as real when |
|---|--:|--:|---|
| alloc/request | -0.6% / +0.0% | 3.2% (action, gen-member, not-found) | gmean beyond ~1%, or one type beyond ~4% (and look at that type's windows: JIT modes) |
| mutator median | +0.2% / -0.0% | 3.8% (items) | gmean beyond ~2%, one type beyond ~5% |
| paired median | +1.1% / +0.4% | 4.9% (items) | as median; per-pair IQR is ±10–17%, single pairs mean nothing |
| per-generation gmean | -2.5%..+4.7% | -7.6%..+9.9% | a result should hold in most generations, not one |
| mutator min | +4.7% / +2.5% | 14.2% (api-small) | not on its own: a single sample on a loaded machine |

Responses: 17/17 identical in both runs (CSP nonces normalised). 27 / 26 of 1020 alloc windows per
run were set aside for a major GC. The first two versions of the method are kept for comparison
(`out/ssr-pair/session2/`: one isolate pair, mean of pre/post windows; `out/ssr-pair/session3/`:
generations but incremental marking on: per-generation gmeans -7.1%..+23.1% and paired IQRs up to
+108% from whole rounds where one isolate ran 2.5x slower).

Unpaired, one isolate (`ssr-alloc base` / `base2`, `out/ssr-alloc/base-noprof.json`, `base2.json`):
alloc/request within 1.5% for 10 of 17 types between the two, 2.4–3.5% for 5 (`blog`, `action`,
`action-enh`, `cookies`, `remote-ssr`), 5.5% (`gen-static`) and 9.4% (`gen-rest`): one isolate's JIT
mode decides. Use ssr-pair for comparisons; ssr-alloc is for profiles and orders of magnitude.

### Dev server (`dev-req base`, run twice)

Alloc/request in the dev server process (HTTP server, Vite middlewares and module runner, kit's
dev middleware, SSR); CPU = thread CPU per request, min of 2 windows of 200 requests, unpaired.

| type | status | alloc KB/req run1 / run2 | diff | CPU ms/req run1 / run2 |
|---|---|--:|--:|--:|
| home | 200 | 631.0 / 631.9 | +0.1% | 1.75 / 1.46 |
| items | 200 | 5642.3 / 5628.2 | -0.2% | 6.46 / 5.67 |
| items-data | 200 | 2071.0 / 2081.2 | +0.5% | 5.31 / 3.45 |
| blog | 200 | 736.8 / 732.6 | -0.6% | 2.75 / 1.83 |
| api-items | 200 | 223.0 / 224.7 | +0.8% | 1.22 / 0.92 |
| api-small | 200 | 209.6 / 211.5 | +0.9% | 1.18 / 0.74 |
| action | 200 | 632.7 / 631.0 | -0.3% | 1.99 / 1.58 |
| action-enh | 400 | 187.5 / 187.0 | -0.3% | 0.83 / 0.56 |
| redirect | 307 | 190.5 / 190.3 | -0.1% | 0.69 / 0.55 |
| not-found | 404 | 532.1 / 533.9 | +0.3% | 1.09 / 1.08 |
| cookies | 200 | 554.4 / 557.3 | +0.5% | 1.22 / 1.24 |
| stream | 200 | 666.8 / 661.9 | -0.7% | 1.26 / 1.42 |
| remote-ssr | 200 | 1257.7 / 1260.8 | +0.2% | 2.34 / 2.43 |
| remote-query | 200 | 261.1 / 250.7 | -4.0% | 1.14 / 0.90 |
| gen-member | 200 | 908.3 / 909.8 | +0.2% | 1.81 / 1.53 |
| gen-rest | 200 | 730.6 / 727.8 | -0.4% | 1.28 / 1.30 |
| gen-static | 200 | 711.3 / 706.7 | -0.7% | 1.26 / 1.16 |

Alloc run-to-run: within 1% for 16 types, 4% for `remote-query`. CPU: 0–50% apart between runs on a
loaded machine; only large changes show.

### fn-pair (`find_route`, 4 isolate pairs per run)

A/A twice: alloc/op -0.2% and -0.1%; median µs/op +0.0% and +1.2% (per generation -0.6%..+3.9%);
paired median +0.4% and +1.3%. Details and the deliberately-worse demo under "fn-pair" below.


## Pieces

| Path | What |
|---|---|
| `apps/ssr/` | The fixture app (kit 3 conventions: config in `vite.config.js`'s `sveltekit({...})`, `#lib` subpath imports, `src/params.js` with `defineParams`, `$app/state`, runes). `gen-routes.mjs` (re)generates its 151 sibling routes. |
| `out/ssr-builds/<variant>/` | A production build of the fixture against one kit checkout: `server/` (kit's `.svelte-kit/output/server` + `bench-server.js`, the `server` instance from `builder.generateServerInstance`), `node_modules/` (the externals, wired to that checkout), `meta.json` (repo, HEAD, dirty files in kit src, versions, externals, remote ids). |
| `out/ssr-pair/<A>-vs-<B>.json` | ssr-pair results incl. every raw sample. |
| `out/ssr-alloc/<variant>.json`, `out/ssr-prof/<variant>/<type>.{cpuprofile,heapprofile}` | ssr-alloc results and profiles. |
| `out/dev-req/<variant>[-tag].{json,cpuprofile}` | dev-req results. |
| `out/logs/` | Logs of the runs quoted below: `session4.sh` (ssr-pair A/A, ssr-alloc; final method), `session5.sh` (fn-pair with generations), `session3.sh` (the profiles behind `out/ssr-profile-base.md`), `session2.sh` (builds, dev-req). `*.s3.log`/`*.s4.log` are per-session logs; `out/ssr-pair/session2/` and `session3/` keep the A/A results of the earlier methods. |
| `tools/ssr-lib.mjs` | Shared: bench-lock / `nice` / `taskset` / `--single-threaded` re-exec, the temp-app wiring (`make_app`), GC tracking and the allocation-window method (`alloc_windows`). |
| `tools/ssr-requests.mjs` | The request suite (17 types) and the response fingerprint (CSP-nonce normalisation). |
| `tools/ssr-attr.mjs` | Profile attribution through the build's sourcemaps (owners, functions, inclusive, "what kit calls into", line-level ticks); also a CLI for any saved profile. |
| `tools/examples/find-route.workload.mjs` | fn-pair workload for `utils/routing.js` `find_route` (the worked example below). |
| `out/fn-example/` | A copy of the build's kit with `find_route` deliberately made worse, for the fn-pair demo. |

Every tool takes the bench lock itself (re-execs under `flock .bench.lock nice -n 5`; there is no
bypass), unless an ancestor process already holds it, so both `node tools/x.mjs` and
`flock .bench.lock nice -n 5 bash my-script.sh` (calling several tools) work without deadlocking.
The lock is shared with other harnesses and is often queued; batch several runs into one script.

## The fixture (`apps/ssr`)

Options that change the per-request server path mirror the real workload app (a SvelteKit app
with 935 components and 400 route files): `compilerOptions.experimental.async` (async SSR) and
`experimental.remoteFunctions`, `tracing.server: true` (no tracer provider registered, so the
OpenTelemetry API's no-op tracer), CSP `mode: 'auto'` with enforced and report-only directives
(per-request nonces), `output.linkHeaderPreload`, `inlineStyleThreshold`, `paths.relative: false`,
a 3-handle `sequence` in `hooks.server.js` (`event.locals`, cookies, `transformPageChunk`,
`filterSerializedResponseHeaders`, response headers), `handleError`. `version.name` is fixed so two
builds of the same source give byte-identical responses. Fake data is generated once from a seeded
PRNG and cached, so a request's work is kit's (and devalue's/svelte's), not the data generator's.

Routes: 9 hand-written (+ layout, error page) and 151 generated siblings so that route matching
and the manifest have realistic breadth: 25 marketing pages and a `[...path]` rest route in a
`(marketing)` group; an `(app)` group with a layout server load, 40 admin sections (every 4th
with a server load), `org/[org=lowercase]` (layout load) with 20 teams each with a
`[member=uuid]` page (page server load), 20 `reports/rNN/[[year=numeric]]` optional-param routes;
25 `api/v1/resource-NN` endpoints. 160 routes, 204 route files.

Request types (`tools/ssr-requests.mjs`; a logged-in browser's headers and cookies):

| type | request | what it exercises |
|---|---|---|
| home | `GET /` | root layout server load only, simple page |
| items | `GET /items` | page server load returning 200 nested items with Dates (devalue `uneval` into the HTML), 177 KB page |
| items-data | `GET /items/__data.json?x-sveltekit-invalidated=01` | client-side navigation data request (devalue `stringify`), layout not re-run |
| blog | `GET /blog/hello-world` | universal `+page.js` that `fetch`es an internal `+server.js` (in-process subrequest, serialized fetch response) |
| api-items | `GET /api/items?limit=20` | `+server.js` JSON endpoint |
| api-small | `GET /api/v1/resource-17` | tiny endpoint among 25 siblings: framework overhead per request |
| action | `POST /login?/login` | native form action (urlencoded), sets a cookie, re-renders with `form` |
| action-enh | `POST /login?/login` (`x-sveltekit-action`) | `use:enhance` action returning `fail(400)`, devalue result |
| redirect | `GET /old-home` | load throws `redirect(307)` |
| not-found | `GET /no/such/page` | 404 through root layout + `+error.svelte` |
| cookies | `GET /prefs?theme=dark` | load reads cookies, sets two |
| stream | `GET /stream` | load returns a promise still pending after render (streamed chunk) |
| remote-ssr | `GET /dashboard` | page `await`s a remote `query` during async SSR |
| remote-query | `GET /_app/remote/<id>/get_stats` | remote query endpoint |
| gen-member | `GET /org/acme/team-17/<uuid>` | 3 server loads (root, group, param layout) + page load, 2 matchers |
| gen-rest | `GET /guides/getting-started/install/linux` | rest param in a group |
| gen-static | `GET /admin/section-33` | static page under the group layout |

## Tools

### build-ssr: build the fixture against a kit checkout

```sh
node tools/build-ssr.mjs base  kit              # ~5 s
node tools/build-ssr.mjs base2 kit              # A/A control: same repo, second build
node tools/build-ssr.mjs mine  kit-wt/mine      # a worktree (pnpm install it first)
```

A temp copy of the app (`out/ssr-work/<variant>/app`, deleted after; `--keep-work` keeps it) gets a
`node_modules` where `@sveltejs/kit` is a real directory: `package.json` + a **copy** of the
checkout's `packages/kit/src` (spec files and test fixtures dropped) + symlinked `types/`. A copy,
not a symlink: Vite resolves symlinks to their real path, and kit's own imports of `vite` /
`svelte` would then resolve from the checkout's `node_modules`, i.e. a second svelte for a
worktree with its own pnpm install. `svelte`, `vite`, `@sveltejs/vite-plugin-svelte` come from
`kit` for every variant; every other kit dependency (devalue, cookie,
`@opentelemetry/api`, ...) from the variant's own `packages/kit/node_modules`.

Kit's runtime **is** bundled into the server output (`ssr.noExternal: ['@sveltejs/kit/src/runtime']`
in kit's plugin; `meta.json` `kit_runtime_bundled: true`), as is svelte's server runtime. What stays
external, and is loaded from `out/ssr-builds/<variant>/node_modules` (the variant's copy):
`@sveltejs/kit` (index), `@sveltejs/kit/internal`, `@sveltejs/kit/internal/server` (incl.
`exports/internal/server/telemetry.js`, `event.js`), `@sveltejs/kit/hooks`, `@sveltejs/kit/params`,
`devalue`, `cookie`, `@opentelemetry/api`. Each build is self-contained, so two builds load
independently in one process (different paths, different module instances) or in workers.

### ssr-pair: paired A/B per request type

```sh
node tools/ssr-pair.mjs base mine                 # ~3 min; prints a table, writes out/ssr-pair/base-vs-mine.json
node tools/ssr-pair.mjs base base2                # A/A control (two builds of the same checkout)
#   [--gens 6] [--rounds 5] [--iters 30] [--warmup 200] [--filter 'items|home']
#   [--alloc-mb 16] [--alloc-windows 5] [--cpu auto|N|none] [--no-iso] [--assets] [--out FILE]
```

- Each variant in its own `worker_thread` (own isolate, heap, GC, hidden classes). `--no-iso`
  loads both builds into one isolate instead (hides shape-only changes, see CONVENTIONS.md).
- `node --single-threaded --no-incremental-marking`: all GC work on the measured thread and in
  atomic pauses, which are subtracted. With incremental marking, a major GC cycle runs marking
  steps and the marking write barrier inside the mutator windows; in the first runs of this
  harness that made one isolate ~2.5x slower for whole rounds at a time (and the A/A paired IQR
  reach +100% on some types). Pinned with `taskset` to the idlest core (`--cpu auto`, chosen
  after the lock is taken). The workers take turns request by request via
  `Atomics` (only one runs at a time), ABBA, the starting variant flipping every round. Each
  worker builds its next `Request` inside its own turn, outside the timed window.
- **Generations**: the pair of workers is torn down and recreated `--gens` times (default 6), the
  worker creation order swapped every generation. Two isolates running identical code can settle
  into JIT states a few % apart for the whole of their life, which no number of rounds inside one
  pair averages out (seen in the first A/A runs, one pair of workers each: in one, B came out 2-6%
  faster on 14 of 17 types with requests interleaved ABBA, so not drift; geometric mean of the
  paired medians -2.75%). The per-generation geometric-mean ratio is printed; its range is the isolate-level
  noise and the honest error bar for a CPU result.
- Per generation: warmup (200 requests of every type per variant), the response check (first
  generation), `--rounds` x `--iters` pairs per type, then the allocation windows (last, when the
  code is warmest).
- **Mutator ms per request** = `performance.now()` around `await server.respond(req)` plus draining
  the body, minus GC pauses (PerformanceObserver `gc`) starting inside the window. The thread CPU
  clock only moves at scheduler ticks, too coarse for a 0.05–3 ms request. Requests do no I/O; the
  only idle inside a window is the `stream` page's `setImmediate` hop.
- **Alloc per request** = V8 `total_allocated_bytes` delta over back-to-back windows of >= 16 MB
  (20–5000 requests, the `Request`s built before the window), `--alloc-windows` per variant per
  generation, windows during which a major GC started set aside, **median** over all generations.
  The counter moves in allocation-buffer steps (a single request can't be read on its own). It is
  not JIT-independent: optimized code allocates less (escape analysis, inlining), so allocation
  per request drifts down while code warms up and can settle in two modes a few % apart in two
  isolates of the same build (seen on `items`: 2.68 vs 2.79 MB per request, each mode stable to
  0.5% within its isolate). Hence windows after the timed rounds, and the median over 6 isolates
  per variant.
- **Responses**: status + sorted headers + body, hashed per type and compared A vs B (and each
  variant against itself, twice), after normalising the per-request CSP nonce (`'nonce-…'` in the
  CSP headers, `nonce="…"` in the HTML, and the same value anywhere else). `same` = identical;
  `same*` = identical after also normalising hashed asset file names (`_app/immutable/…/x.HASH.js`):
  expected when B changes kit's *client* runtime (the client chunks get new hashes); add `--assets`
  to accept that. `DIFF`/`UNSTABLE` print the first differing line.
- Report per type: alloc KB/request A, B, B/A; mutator ms min and median A, B, B/A; paired median
  (median over the adjacent A,B pairs of B/A) with its IQR; range of the per-generation median
  ratios. Bottom line: geometric means over the types, the per-generation range, and how many
  alloc windows were set aside.

### ssr-alloc: one variant, per type, plus profiles

```sh
node tools/ssr-alloc.mjs base                                   # alloc + unpaired mutator ms, ~1 min
#   [--filter RE] [--warmup 200] [--alloc-mb 16] [--alloc-windows 5] [--timed 100] [--prof-ms 2000] [--interval 50] [--json FILE]
node tools/ssr-alloc.mjs base --prof --md out/ssr-profile-base.tables.md   # + per-type CPU and allocation profiles, ~3 min
node tools/ssr-attr.mjs out/ssr-prof/base/items.cpuprofile --top 30         # re-summarise a saved profile
node tools/ssr-attr.mjs out/ssr-prof/base/home.heapprofile --owner '^kit:'
node tools/ssr-attr.mjs out/ssr-prof/base/api-small.cpuprofile --lines 'find_route|internal_respond'   # self samples by source line
```

`--prof`, per request type: a CPU profile (V8 sampling profiler, 50 µs) over ~2 s of that type
(requests pre-built outside the profile), then an allocation-sampling profile (`HeapProfiler`
sampling every 1 KB, including objects later freed by minor/major GC, i.e. all allocation, not
just retained) over >= 64 MB. Attribution (`ssr-attr.mjs`) maps bundled frames back through the
build's sourcemaps to `packages/kit/src/...`, `svelte/src/...`, devalue, cookie, otel, app, node
internals; V8 builtins and native frames (RegExp, `JSON.stringify`, `String.prototype.replace`,
`Array.prototype.join`, Map ops...) are charged to their nearest JS caller and shown as
`[builtin] <- caller`. Code kit generates into the server output (the manifest object, its
`matchers` thunk) has no source map and is shown as `kit:generated:<file>`. A third view charges
non-kit code (node's undici `Request`/`Response`/`Headers`, devalue, svelte, otel) to the nearest
kit frame below it on the stack (`<kit function> => node`): what kit *calls into*. Inclusive
weights only see synchronous stacks: work after an `await` resumes from the microtask queue without
its caller, so inclusive % of async functions (`internal_respond`, `render_page`, ...) is a lower
bound. The `--md` tables give the "typical request" (every type weighted equally) and "one
request of each type" (weighted by its per-request ms or bytes) totals, then each type's own top
functions.

### fn-pair: paired function-level A/B

```sh
node tools/fn-pair.mjs <A.js> <B.js> <export> <workload.mjs> [--gens 4] [--rounds 5] [--iters 20] [--batch-ms 2] [--warmup-ms 1000] [--alloc-mb 16] [--alloc-windows 5] [--cpu auto]
node tools/fn-pair.mjs <A.js> <export> <workload.mjs> --aa     # A/A control  (~15-20 s each)
```

Two module files (typically the same kit source file in the base repo and in a worktree, which
resolve their own relative imports and deps), one export, a workload module giving the arguments.
Each side in its own worker (own isolate), one pinned core, `--single-threaded
--no-incremental-marking`, batches of ~2 ms (the same number of ops per batch for both, calibrated
on A), ABBA batch by batch, and the pair of workers recreated `--gens` times with the creation order
swapped (as in ssr-pair); per op: mutator µs min and median, B/A, per-generation range, paired
median with IQR; alloc bytes per op = median of 5 windows of >= 16 MB per generation (major-GC
windows set aside); every
case's return value serialised (key order kept; Map/Set/Date/RegExp/BigInt/undefined/-0/cycles)
and compared between A and B. Workload API (see `tools/examples/find-route.workload.mjs`):
`export const globals` (set on `globalThis` before the import, e.g. `__SVELTEKIT_DEV__`),
`export async function setup(mod, exp, ctx)` (returns the function; build fixtures with the
module's own helpers; `ctx.file` is the module path), `export function cases(ctx)` (array of
argument lists; one op = one call per case), `export const fresh = true` if the function mutates
its arguments (rebuilt untimed before every op).

Worked example: kit's route matcher, `packages/kit/src/utils/routing.js` `find_route` (respond.js
calls it once per request with the manifest's routes; 2.4% of a typical request's CPU, see
`out/ssr-profile-base.md`). The workload (`tools/examples/find-route.workload.mjs`) reads the
fixture's 160 route ids in manifest order from `out/ssr-builds/base/server/bench-server.js`, parses
them with the side's *own* `parse_route_id`, wraps the fixture's three param matchers with the
side's own `defineParams` (kit 3 matchers are Standard Schema objects), and calls `find_route` for
18 paths (the request suite's plus misses) per op.

```sh
# A/A control
node tools/fn-pair.mjs kit/packages/kit/src/utils/routing.js find_route \
     tools/examples/find-route.workload.mjs --aa
# A = base, B = a copy where the loop is `for (const route of [...routes])` (copies the list per call)
node tools/fn-pair.mjs kit/packages/kit/src/utils/routing.js \
     out/fn-example/node_modules/@sveltejs/kit/src/utils/routing.js find_route \
     tools/examples/find-route.workload.mjs
# a real candidate: B is the same file in a worktree (its relative imports resolve there)
node tools/fn-pair.mjs kit/packages/kit/src/utils/routing.js \
     kit-wt/<name>/packages/kit/src/utils/routing.js find_route \
     tools/examples/find-route.workload.mjs
```

Results (`out/logs/fn-pair-find_route-{aa,aa2,demo}.s5.log`; per op = 18 calls):

| run | alloc bytes/op A → B | alloc B/A | median µs/op A → B | median B/A | per generation | paired median [IQR] | returns |
|---|---|--:|---|--:|---|--:|---|
| A/A | 7096 → 7082 | -0.2% | 64.41 → 64.42 | +0.0% | -0.6%..+1.2% | +0.4% [-1.4%, +2.3%] | identical |
| A/A again | 7101 → 7094 | -0.1% | 63.26 → 64.01 | +1.2% | -0.2%..+3.9% | +1.3% [-0.8%, +4.2%] | identical |
| demo (`[...routes]`) | 7110 → 31412 | **+341.8%** | 63.19 → 65.91 | **+4.3%** | -1.4%..+7.6% | +4.5% [+0.4%, +8.0%] | identical |

Allocation is the sharp instrument at function level (A/A ±0.2%; the demo's 1.35 KB per call of
copied arrays shows in every generation at +342–346%). CPU resolves a ~4% change, but only
across generations: one pair of isolates alone could have shown anything from -1.4% to +7.6% for
the demo, and +3.9% for the A/A. Earlier sessions without generations gave A/A paired medians of
-0.4%, -0.04% and +2.6% (`*.s2/s3/s4.log`; their alloc figures predate the fix of the per-op
estimate and are wrong).

### dev-req: the dev server

```sh
node tools/dev-req.mjs base --tag run1        # ~1 min: Vite dev server for the fixture with base's kit
node tools/dev-req.mjs base --tag run2        # run-to-run spread
node tools/dev-req.mjs mine --repo kit-wt/mine
#   [--n 200] [--reps 2] [--warmup 30] [--filter RE] [--prof]
```

The dev server (`vite.createServer`, `server.watch: null`, `hmr: false`) runs in a child process
(`--single-threaded`, cwd = a temp copy of the app wired to the variant's kit as in build-ssr); the
parent sends the HTTP requests with `fetch` and reads the child's `total_allocated_bytes` and
`process.threadCpuUsage()` over IPC around windows of N back-to-back requests per type. So the
numbers include Node's HTTP server, Vite's middlewares and module runner, kit's dev middleware and
runtime, not the client. One variant per process (alloc is deterministic, so no pairing); CPU is
unpaired, a tick-granular sum over the window: use alloc to compare. `--prof` adds a CPU profile
of the child over the measured windows with the ssr-attr owner split.

## Caveats: what each metric can and cannot detect

- **Alloc/request is the primary SSR metric.** It is a count, not a time: load on the machine
  doesn't move it. It does move with the isolate's JIT state (optimized code allocates less), so
  it is not exact: with the median of 30 windows per variant (6 isolates x 5) the A/A difference
  is up to 3.2% on one type and 0.6% on the geometric mean (table above). A change smaller than
  that on one type is not established; a consistent change across many types is. It sees every
  allocation kit's code and what it calls (undici `Request`/`Response`/`Headers`, devalue, svelte)
  makes, including short-lived garbage. It does not see CPU-only changes (a faster regex, fewer
  `Map` lookups on existing objects) or allocation outside the request (startup, `server.init`).
- **Mutator ms is a paired time, so it is noisy at the scale of kit's per-request overhead.**
  A typical request is 0.1–0.5 ms; kit's own functions are 1–4% of that each. The paired median's
  IQR per pair is about ±10–20% (single requests jitter); the per-type medians move by a few %
  between isolates (the generations' range), so a single-type CPU difference below ~3–5% is not
  resolvable here, and a geometric-mean difference below ~1–2% is not either. Use fn-pair for a
  change to one function (its allocation to ±0.2%, its CPU to ~±2–4% across generations), and
  the profiles to see whether the function matters per request. `min` is the most stable per-type statistic for
  sub-0.2 ms requests but is a single sample: read it with the median.
- **One isolate per variant is deliberate** (`--no-iso` is the exception): in a shared isolate the
  two builds share inline caches only if they share code, which separately bundled builds don't,
  but they do share the GC heap and its timing. The cost is per-isolate JIT variance, handled by
  generations.
- **GC time is excluded from mutator ms**, by subtracting pauses that start inside a window
  (`--single-threaded`: all GC on the measured thread). An allocation reduction shows up in alloc
  and in `GC ms` (ssr-alloc), not in mutator ms. A change that makes objects survive longer
  (more promotion) shows up as more GC work, not in alloc/request.
- **Profiles are attribution only.** 50 µs sampling inflates tiny functions slightly and the
  profiler adds its own overhead, so read them as shares, never as times. Inclusive % only follows
  synchronous stacks (see ssr-alloc). Line-level ticks (`ssr-attr.mjs --lines`) map the bundled
  line's first segment back to the source, so they're approximate to a line or two.
- **The fixture is a fixture.** Fake data is generated once and cached, so loads cost nothing; a
  real app's database time dominates its wall time and is invisible here. `items` and
  `items-data` measure devalue more than kit. Tracing is on (`tracing.server`, as in the real app)
  with the OpenTelemetry API's no-op tracer; a real exporter (Sentry) costs more per span.
- **Responses are compared, not validated**: identical bytes (after nonce normalisation) between
  A and B is the check; a variant that changes output on purpose shows `DIFF` with the first
  differing line, and `--assets` covers client-runtime hash changes (`same*`).
- **dev-req** runs one variant per process (unpaired): compare alloc (run-to-run within 1% per
  type, 4% on `remote-query`; table above); its CPU is a thread CPU sum at tick granularity under machine load, so only large
  differences show. It includes Vite's and Node's HTTP work. In dev a remote function is only
  registered after a page that imports it was rendered; dev-req renders `/dashboard` first when
  `remote-query` is run without `remote-ssr`.
- **fn-pair** measures a function in isolation: realistic arguments matter (the example builds the
  fixture's real route list), and a function that is cheap in isolation can still matter through
  allocation it causes elsewhere — check the SSR metrics too.
- **Kit's dependencies come from the variant** (devalue, cookie, ...): a worktree with a different
  lockfile changes them too (`meta.json` records versions). svelte, vite and vite-plugin-svelte
  always come from the base checkout.

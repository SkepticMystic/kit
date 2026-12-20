# Where kit's server runtime spends a request — base (`kit` @ f9d091c46)

Production build of the SSR fixture (`apps/ssr`, 160 routes; config mirrors the real app:
async SSR, remote functions, `tracing.server` with no tracer registered, CSP nonces, Link-header
preloads, 3-handle `sequence`), `server.respond(request)` in-process, Node v26.15.1
`--single-threaded`, svelte 5.59.2, devalue 6.0.4. 17 request types (`tools/ssr-requests.mjs`).

Sources:
- Per-request cost: `tools/ssr-pair.mjs base base2` (A/A, median over 6 isolates per variant;
  `out/ssr-pair/base-vs-base2.json`, session 4).
- Attribution: `tools/ssr-alloc.mjs base --prof` (session 3): per type a V8 CPU profile (50 µs
  sampling, ~2 s of that type) and an allocation-sampling profile (every 1 KB, incl. objects
  freed by GC, >= 64 MB), mapped through the build's source maps (`tools/ssr-attr.mjs`).
  Profiles: `out/ssr-prof/base/<type>.{cpuprofile,heapprofile}`. All generated tables, incl. the
  top 15 functions of every request type: `out/ssr-profile-base.tables.md`.
- Profile shares are attribution, not times. "≈ µs" converts a share with the type's mutator time
  and is an order of magnitude. "Self" includes the V8 builtins a function calls directly
  (`[join] in render_response`); inclusive % only follows synchronous stacks (after an `await`,
  code resumes without its caller), so it is a lower bound for async functions.
- "Typical request" = the 17 types weighted equally (mean of per-type shares). `items` and
  `items-data` (200 nested items with Dates) are dominated by devalue and would swamp a
  cost-weighted view; that view is in the tables file too.

## Summary: top kit-runtime hot spots (typical request = the 17 types weighted equally)

CPU = self time incl. the builtins it calls; "+ node" = node/otel code called directly from it
(charged to the nearest kit frame). Paths under `packages/kit/src`.

| # | where | CPU | alloc | what |
|--:|---|--:|--:|---|
| 1 | `runtime/server/page/render.js:59` `render_response` | 3.7% + 4.7% node | 5.5% + 3.2% node | HTML assembly, CSP headers, preload sets, `new Response`/`TextEncoder`; 5–7% self on every page type |
| 2 | generated `matchers` thunk (`core/generate_manifest/index.js:127`, awaited per request at `runtime/server/respond.js:375`) | 1.2% + 3.0% node | 1.1% | `await import('./entries/params.js')` on every request (not `__memo`ized like nodes/endpoints): 4.2% inclusive, **9.8% of `api-small`** |
| 3 | tracing: `runtime/server/respond.js:835` `propagate_context`, `exports/internal/server/telemetry.js:33/40` `record_span`, otel no-op tracer | 4.8% total | 10.2% total | no tracer registered, yet `Object.fromEntries(req.headers)` + `propagation.extract` per request and a span per handle/load/action; **10.7% CPU / 25.5% bytes of `api-small`** |
| 4 | `utils/routing.js:406` `find_route` | 2.4% | – | linear `route.pattern.exec(path)` over 160 routes (line 408 = 2.3%); 4.4% on endpoints and 404s |
| 5 | `utils/url.js:125` `make_trackable` | 1.6% | 1.7% | per server `load`: URL copy, 5 `defineProperty` getters, a Proxy, two inspect symbols added to URL instances |
| 6 | `runtime/server/respond.js:93` `internal_respond` | 1.5% + 1.4% node | 1.8% + 1.3% node | reserved-param scan of `searchParams`, `get_cookies`, `new URL` |
| 7 | `runtime/server/page/render.js:296` `add_preload` | 1.2% | – | `encodeURI` + `join` per preloaded asset into the Link header |
| 8 | CSP: `runtime/server/page/csp.js:218` `get_header` + `:7` `generate_nonce` | 0.6% + 1.0% node | 1.1% | both CSP headers re-serialised from directive objects per page; `crypto.getRandomValues` + base64 nonce |
| 9 | `runtime/server/page/index.js:42` `render_page` | 0.9% | 1.0% | |
| 10 | `runtime/server/respond.js:623` `resolve` / `utils/url.js:92` `decode_pathname` | 0.7% / 0.7% | – | closures replacing `cookies.set`/`setHeaders` in `finally`; `split/map(decodeURI)/join`, twice per request |
| – | `exports/hooks/sequence.js:103` + `exports/internal/server/event.js:58` `with_request_store` | 0.1% | 3.1% + 1.1% | per handle: span, `merge_tracing`, an `AsyncLocalStorage` frame, closures |
| – | `runtime/server/page/data_serializer.js:93/199` `add_node` => devalue | 8.4% / 4.0% (devalue) | 7.8% / 5.0% | the serializer calls; devalue's own work (51–68% of `items`/`items-data`) |

Kit's own code is 28.8% of CPU self time and 49% of allocated bytes on a typical request; node
(undici `Request`/`Response`/`Headers`, streams, ESM loader) 11–66% of CPU depending on type.

## Cost per request

From the session-4 A/A runs (`base`, 6 isolates per run, both runs pooled): allocation is the
median of 60 windows of >= 16 MB; mutator ms (wall minus GC pauses) on a loaded machine, so
absolute times are indicative only (a quieter single-isolate run had `home` at 0.159 ms min).

| type | request | response | alloc KB/req | mutator min ms | median ms |
|---|---|---|--:|--:|--:|
| home | `GET /` | 200, 3.2 KB | 172.7 | 0.217 | 0.329 |
| items | `GET /items` (200 items, Dates) | 200, 173.2 KB | 2797.3 | 2.042 | 2.746 |
| items-data | `GET /items/__data.json` | 200, 102.6 KB | 1815.2 | 1.481 | 1.941 |
| blog | `GET /blog/[slug]` (universal load fetches a `+server.js`) | 200, 8.3 KB | 270.6 | 0.418 | 0.605 |
| api-items | `GET /api/items?limit=20` | 200, 8.8 KB | 60.3 | 0.153 | 0.213 |
| api-small | `GET /api/v1/resource-17` | 200, <1 KB | 48.0 | 0.082 | 0.128 |
| action | `POST /login?/login` (form) | 200, 3.4 KB | 212.0 | 0.307 | 0.474 |
| action-enh | `POST /login?/login` (`use:enhance`, fail 400) | 400, 0.1 KB | 66.9 | 0.135 | 0.209 |
| redirect | `GET /old-home` (load redirects) | 307, <1 KB | 92.9 | 0.155 | 0.220 |
| not-found | `GET /no/such/page` | 404, 2.9 KB | 159.4 | 0.244 | 0.356 |
| cookies | `GET /prefs` (cookies read/set) | 200, 3.1 KB | 190.3 | 0.283 | 0.411 |
| stream | `GET /stream` (streamed promise) | 200, 7.0 KB | 287.0 | 0.383 | 0.570 |
| remote-ssr | `GET /dashboard` (remote query in SSR) | 200, 4.2 KB | 206.0 | 0.292 | 0.423 |
| remote-query | `GET /_app/remote/<id>/get_stats` | 200, 0.9 KB | 91.4 | 0.140 | 0.197 |
| gen-member | `GET /org/acme/team-17/<uuid>` (4 server loads, 2 matchers) | 200, 4.4 KB | 274.3 | 0.337 | 0.487 |
| gen-rest | `GET /guides/a/b/c` (rest param) | 200, 3.6 KB | 206.5 | 0.278 | 0.398 |
| gen-static | `GET /admin/section-33` | 200, 3.3 KB | 195.9 | 0.253 | 0.377 |

A/A noise floor (same build twice): alloc ±3% per type, ±0.6% geometric mean; mutator median ±4% per type, ±0.2% geometric mean. See `README-ssr.md`.

## Who spends it

Per type, share of CPU self time (builtins charged to their JS caller) and of allocated bytes:

| type | kit CPU | node CPU | devalue CPU | svelte CPU | GC CPU | kit alloc | node alloc | devalue alloc | svelte alloc |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| home | 34.3% | 26.2% | 7.5% | 6.1% | 14.6% | 54.2% | 12.4% | 9.1% | 16.2% |
| items | 10.4% | 10.7% | 51.1% | 6.8% | 7.0% | 18.8% | 7.2% | 54.4% | 4.9% |
| items-data | 7.7% | 12.7% | 68.0% | | 9.4% | 8.0% | 6.7% | 84.8% | |
| blog | 34.2% | 29.8% | 5.0% | 4.8% | 15.6% | 55.3% | 19.1% | 5.6% | 11.3% |
| api-items | 14.9% | 66.1% | | | 9.4% | 44.2% | 44.7% | | |
| api-small | 27.9% | 39.5% | | | 18.1% | 56.7% | 29.2% | | |
| action | 33.5% | 30.5% | 7.6% | 5.1% | 10.8% | 55.0% | 16.7% | 11.0% | 10.7% |
| action-enh | 29.2% | 40.7% | 4.2% | | 14.5% | 53.9% | 35.4% | 1.5% | |
| redirect | 34.8% | 17.0% | 10.6% | | 28.4% | 60.6% | 11.0% | 17.1% | |
| not-found | 37.5% | 26.5% | 8.7% | 5.9% | 9.4% | 54.4% | 12.9% | 11.9% | 13.8% |
| cookies | 36.8% | 25.8% | 7.9% | 5.6% | 11.4% | 57.7% | 12.1% | 11.3% | 11.8% |
| stream | 28.8% | 18.9% | 22.1% | 4.4% | 14.5% | 44.1% | 8.8% | 34.6% | 8.2% |
| remote-ssr | 33.5% | 24.1% | 12.6% | 6.9% | 10.7% | 53.1% | 10.4% | 16.9% | 11.7% |
| remote-query | 28.2% | 30.3% | 11.1% | | 20.1% | 53.4% | 17.5% | 19.6% | |
| gen-member | 33.4% | 20.1% | 14.1% | 5.8% | 12.8% | 52.6% | 8.0% | 19.4% | 13.4% |
| gen-rest | 32.1% | 22.3% | 9.3% | 6.8% | 16.8% | 54.5% | 10.2% | 12.5% | 16.2% |
| gen-static | 33.1% | 23.8% | 7.9% | 6.7% | 16.7% | 56.4% | 10.6% | 10.1% | 16.7% |

The rest: app (fixture code, 1–4%, 11% on `items`), cookie (~1%), otel (1–3%), V8 "(program)"
(5–7%). "node" is mostly undici's `Request`/`Response`/`Headers`/body streams, `TextEncoder`,
`crypto.getRandomValues`, `new URL`, and the ESM loader (see the `matchers` finding). On a typical
request kit's own code is **28.8% of CPU self time and 49% of allocated bytes**; with what kit
calls into (node, devalue, otel) charged to the nearest kit frame, most of the rest is kit's
choice too.

## Kit hot spots, typical request

Self (incl. builtins it calls directly), mean over the 17 types; ≈ µs with the mean mutator min
(343 µs/request); bytes with the mean allocation (411 KB/request):

| # | kit function (`packages/kit/src/...`) | CPU self | ≈ µs/req | alloc self | hottest lines (share of CPU) |
|--:|---|--:|--:|--:|---|
| 1 | `runtime/server/page/render.js:59` `render_response` | 3.7% | 12.6 | 3.5% + 2.0% `[join]` | CSP headers 594/598 (0.31%), `inline_styles` loop 259 (0.21%), `new Response` 658 (0.16%), `app.start(...)` script template 513 (0.15%), modulepreload `Set` 255 (0.14%); + 4.7% CPU in node under it (`Response`, `Headers`, `TextEncoder`) |
| 2 | `utils/routing.js:406` `find_route` | 2.4% | 8.2 | – | `route.pattern.exec(path)` 408: 2.30% — a linear regex scan of all 160 routes per request (4.4% of `api-small`, `not-found`) |
| 3 | generated manifest `matchers` thunk (`core/generate_manifest/index.js:127`, called by `runtime/server/respond.js:375`) | 1.2% | 4.2 | 1.1% (node) | `await import('./entries/params.js')` on **every** request: not wrapped in `__memo` like `nodes`/`endpoint`; plus **3.0%** in node's ESM loader under it (`resolveSync`, `importModuleDynamicallyCallback`): **4.2% inclusive** (a lower bound: the loader's async part resumes without this frame), **9.8% of `api-small`** |
| 4 | `utils/url.js:125` `make_trackable` | 1.6% | 5.3 | 1.7% | per server `load` (load_data.js:44): 5 `defineProperty` getters 158 (0.66%), two `Symbol.for('nodejs.util.inspect.custom')` properties added to the URL instance and its `searchParams` 177/172 (0.50%), `searchParams` Proxy 128 (0.30%) |
| 5 | `runtime/server/respond.js:93` `internal_respond` | 1.5% | 5.2 | 1.8% | reserved `x-sveltekit-*` query-param scan 178 (0.22%), `get_cookies` 186, `new URL(request.url)` 95 |
| 6 | `runtime/server/page/render.js:296` `add_preload` | 1.2% | 4.0 | – | `link_headers.add(\`<${encodeURI(path)}>; ${attributes.join('; ')}\`)` per JS/CSS/font preload |
| 7 | tracing: `runtime/server/respond.js:835` `propagate_context` | 1.0% | 3.5 | 0.9% + 1.6% (node) | `propagation.extract(context.active(), Object.fromEntries(req.headers))` 841 on every request, though no tracer is registered; + 0.8% CPU in node under it |
| 8 | `runtime/server/page/index.js:42` `render_page` | 0.9% | 2.9 | 1.0% | |
| 9 | tracing: `exports/internal/server/telemetry.js:40` (`record_span`'s `startActiveSpan` callback) | 0.8% | 2.6 | 2.6% (+2.2% `record_span`, +2.8% otel) | one span per handle in `sequence` (`exports/hooks/sequence.js:103`), per load, per action, per remote call |
| 10 | `runtime/server/respond.js:623` `resolve` | 0.7% | 2.5 | – | the `finally` that replaces `event.cookies.set` / `event.setHeaders` with closures 803/808 (0.33%) |
| 11 | `utils/url.js:92` `decode_pathname` | 0.7% | 2.4 | – | `split('%25').map(decodeURI).join('%25')`, called twice per request (respond.js:304, 306) |
| 12 | `runtime/server/page/csp.js:218` `get_header` (+ `generate_nonce` csp.js:7) | 0.6% (+1.0% node) | 2.0 (+3.4) | 0.6% + 0.5% `[push]` | both CSP headers rebuilt from the directive objects per response (277/269); a fresh nonce via `crypto.getRandomValues` + base64 per page |
| 13 | `exports/hooks/sequence.js:103` (per-handle wrapper) | 0.1% | – | 2.1% + 1.0% `[Map]` | per handle: a span, `merge_tracing`, `with_request_store` (an `AsyncLocalStorage` frame, the `[Map]`), a `resolve` closure, a `transformPageChunk` wrapper (`[replace]` 1.2% is the app's own transform) |
| 14 | `exports/internal/server/event.js:58` `with_request_store` | – | – | 1.1% `[Map]` | `AsyncLocalStorage.run` per handle / load |
| 15 | `exports/internal/shared.js:57` `SvelteKitError` | 0.2% | 0.6 | – | 2.8% of a 404: an `Error` (stack capture) for every unmatched route (respond.js:781) |

Kit's choice of serializer calls, charged to the kit frame that calls devalue:
`runtime/server/page/data_serializer.js:93` `add_node` => devalue **8.4%** CPU / 7.8% bytes
(`uneval` of server data into the HTML), `data_serializer.js:199` `add_node` => devalue 4.0% /
5.0% (`stringify` for `__data.json`), `runtime/app/internal/transport.js:95` => devalue 0.9%
(remote functions, actions). On `items` devalue is 51% of CPU and 54% of bytes, on `items-data`
68% / 85%.

Tracing (`tracing.server: true`, no SDK registered, so the OpenTelemetry API's no-op tracer) costs
the typical request **4.8% of CPU and 10.2% of allocated bytes** (self time of `telemetry.js`,
`propagate_context` and `@opentelemetry/api`, plus the node code they call: spans' attribute
objects, the `startActiveSpan` closures, the context `Map`s, `Object.fromEntries(req.headers)`);
on `api-small` **10.7% of CPU and 25.5% of bytes**. The real app has Sentry registered, which
costs more per span.

Inclusive, same weighting (synchronous stacks only): `render_response` 14.6%,
`record_span` 14.1%, `internal_respond` 12.2%, `with_request_store` 12.0%,
`page/index.js:171` (the per-node server-load promise) 10.9%, `data_serializer.js:93` `add_node`
8.7%, `propagate_context` 6.3%, `render_page` 4.9%, generated `matchers` 4.2%,
`runtime/server/data/index.js:88` 4.1%, `endpoint.js:62` 3.8%, `root.svelte` 3.2%.

## Per request type

Top kit functions per type by CPU self and by allocation (share of that type; KB per request),
and the top non-kit functions (GC and "(program)" left out). Paths under `packages/kit/src`
(`runtime/server/` dropped). Each type's full top-15 lists: `out/ssr-profile-base.tables.md`.

| type | kit, CPU self | kit, allocation | top non-kit, CPU self |
|---|---|---|---|
| home | `page/render.js:59` render_response 6.3%; `page/render.js:296` add_preload 2.3%; `utils/url.js:125` make_trackable 2.1% | `page/render.js:59` render_response 7.2% (12.6 KB); `page/load_data.js:22` load_server_data 2.9% (5.1 KB) | devalue:`src/uneval.js:78` walk 2.0%; [randomFillSync] in node:`internal/crypto/random:167` randomFillSync 1.7% |
| items | `page/render.js:59` render_response 2.7%; `page/data_serializer.js:37` replacer$1 0.6%; `utils/url.js:125` make_trackable 0.4% | [join] in `page/render.js:59` render_response 9.2% (245.8 KB); [join] in `page/data_serializer.js:111` get_data 3.0% (81.0 KB) | devalue:`src/uneval.js:355` actually_stringify 12.2%; devalue:`src/uneval.js:78` walk 9.7% |
| items-data | `page/data_serializer.js:147` Promise 1.1%; `page/data_serializer.js:221` get_data 0.7%; `respond.js:93` internal_respond 0.7% | [join] in `page/data_serializer.js:221` get_data 5.8% (105.2 KB); `page/load_data.js:22` load_server_data 0.3% (4.6 KB) | devalue:`src/stringify.js:114` flatten 33.0%; devalue:`src/stringify.js:20` stringify 11.8% |
| blog | `page/render.js:59` render_response 4.4%; `utils/routing.js:406` find_route 1.7%; `page/serialize_data.js:43` serialize_data 1.6% | `page/render.js:59` render_response 4.5% (12.1 KB); [replace] in `exports/hooks/sequence.js:110` transformPageChunk 3.4% (9.0 KB) | devalue:`src/uneval.js:78` walk 1.5%; [parse] in node:`internal/url:894` URL 1.4% |
| api-items | `respond.js:93` internal_respond 2.0%; `utils/routing.js:406` find_route 1.9%; `generated:bench-server.js:1289` matchers 1.6% | `exports/internal/server/telemetry.js:40` (anonymous) 5.2% (3.2 KB); `exports/hooks/sequence.js:103` fn 4.7% (2.8 KB) | node:`internal/deps/undici/undici:3004` serializeJavascriptValueToJSONString 38.1%; node:`internal/deps/undici/undici:7032` pull 1.6% |
| api-small | `utils/routing.js:406` find_route 4.4%; `respond.js:93` internal_respond 3.3%; `generated:bench-server.js:1289` matchers 2.9% | `exports/internal/server/telemetry.js:40` (anonymous) 6.6% (3.1 KB); `exports/hooks/sequence.js:103` fn 6.0% (2.8 KB) | node:`internal/modules/esm/loader:794` resolveSync 2.4%; node:`internal/deps/undici/undici:13238` json 1.9% |
| action | `page/render.js:59` render_response 5.5%; `utils/url.js:125` make_trackable 2.8%; `utils/routing.js:406` find_route 2.1% | `page/render.js:59` render_response 6.0% (12.7 KB); `utils/url.js:125` make_trackable 2.7% (5.7 KB) | devalue:`src/uneval.js:78` walk 2.2%; devalue:`src/uneval.js:355` actually_stringify 1.8% |
| action-enh | `utils/routing.js:406` find_route 5.0%; `respond.js:93` internal_respond 2.2%; `generated:bench-server.js:1289` matchers 2.0% | `respond.js:93` internal_respond 5.1% (3.4 KB); `exports/internal/server/telemetry.js:40` (anonymous) 4.8% (3.2 KB) | devalue:`src/stringify.js:114` flatten 2.0%; node:`internal/modules/esm/loader:794` resolveSync 2.0% |
| redirect | `utils/routing.js:406` find_route 3.8%; `utils/url.js:125` make_trackable 3.8%; `exports/internal/server/telemetry.js:40` (anonymous) 2.8% | `utils/url.js:125` make_trackable 6.6% (6.2 KB); `exports/internal/server/telemetry.js:40` (anonymous) 4.6% (4.3 KB) | devalue:`src/uneval.js:78` walk 2.6%; devalue:`src/uneval.js:355` actually_stringify 2.5% |
| not-found | `page/render.js:59` render_response 7.2%; `utils/routing.js:406` find_route 4.4%; `exports/internal/shared.js:57` SvelteKitError 2.8% | `page/render.js:59` render_response 8.0% (12.4 KB); [join] in `page/render.js:59` render_response 2.9% (4.5 KB) | devalue:`src/uneval.js:78` walk 2.2%; [randomFillSync] in node:`internal/crypto/random:167` randomFillSync 1.9% |
| cookies | `page/render.js:59` render_response 6.2%; `utils/routing.js:406` find_route 3.1%; `utils/url.js:125` make_trackable 2.5% | `page/render.js:59` render_response 6.4% (11.7 KB); `utils/url.js:125` make_trackable 3.3% (6.0 KB) | devalue:`src/uneval.js:78` walk 2.1%; devalue:`src/uneval.js:355` actually_stringify 1.9% |
| stream | `page/render.js:59` render_response 5.1%; `utils/routing.js:406` find_route 2.7%; `utils/url.js:125` make_trackable 1.8% | `page/render.js:59` render_response 2.8% (7.7 KB); [join] in `page/render.js:59` render_response 2.6% (7.1 KB) | devalue:`src/uneval.js:355` actually_stringify 5.3%; devalue:`src/uneval.js:78` walk 5.1% |
| remote-ssr | `page/render.js:59` render_response 6.5%; `page/render.js:296` add_preload 1.8%; `utils/url.js:125` make_trackable 1.8% | `page/render.js:59` render_response 6.0% (12.2 KB); [join] in `page/render.js:59` render_response 2.4% (4.8 KB) | devalue:`src/uneval.js:78` walk 2.9%; devalue:`src/uneval.js:355` actually_stringify 2.7% |
| remote-query | `utils/routing.js:406` find_route 3.1%; `remote-functions.js:214` handle_remote_call_internal 2.1%; `respond.js:93` internal_respond 2.1% | `respond.js:93` internal_respond 3.8% (3.4 KB); `exports/internal/server/telemetry.js:40` (anonymous) 3.8% (3.4 KB) | devalue:`src/stringify.js:114` flatten 6.5%; node:`internal/deps/undici/undici:3004` serializeJavascriptValueToJSONString 1.8% |
| gen-member | `page/render.js:59` render_response 5.7%; `utils/routing.js:406` find_route 3.3%; `utils/url.js:125` make_trackable 3.0% | `page/render.js:59` render_response 5.3% (14.3 KB); `utils/url.js:125` make_trackable 4.5% (11.9 KB) | devalue:`src/uneval.js:78` walk 3.6%; devalue:`src/uneval.js:355` actually_stringify 3.5% |
| gen-rest | `page/render.js:59` render_response 6.4%; `utils/url.js:125` make_trackable 2.4%; `page/render.js:296` add_preload 2.0% | `page/render.js:59` render_response 6.3% (12.7 KB); `utils/url.js:125` make_trackable 2.9% (5.7 KB) | devalue:`src/uneval.js:78` walk 2.4%; devalue:`src/uneval.js:355` actually_stringify 2.2% |
| gen-static | `page/render.js:59` render_response 6.7%; `utils/url.js:125` make_trackable 2.5%; `page/render.js:296` add_preload 2.3% | `page/render.js:59` render_response 6.9% (13.2 KB); `utils/url.js:125` make_trackable 3.2% (6.1 KB) | devalue:`src/uneval.js:78` walk 2.0%; devalue:`src/uneval.js:355` actually_stringify 1.9% |

Notes per type:
- **Pages** (home, action, cookies, not-found, gen-*, remote-ssr, stream): `render_response` is
  the top kit function everywhere (5–7% CPU, 11–14 KB/request), then `make_trackable` (one per
  server `load`: 11.9 KB on gen-member with 4 loads), `add_preload`, `find_route`. svelte's
  `#collect_content_async` (async SSR) is the largest single allocator on simple pages (7.3% of
  home's bytes).
- **items / items-data / stream**: devalue (`uneval` into the HTML, `stringify` for
  `__data.json`); kit's own part is the string assembly around it (`[join]` in `render_response`,
  246 KB per `items` request; `[join]` in `data_serializer.js:221` `get_data`, 105 KB per
  `items-data` request).
- **Endpoints and remote/action JSON** (api-small, api-items, action-enh, remote-query): no
  rendering, so the fixed per-request path dominates: `find_route` (3–5%), `internal_respond`,
  the per-request `matchers` import (2–3% self + ESM loader), tracing spans, `sequence`'s
  per-handle wrappers; node's undici `Request`/`Response`/`Headers` is 30–66% of CPU.
- **redirect**: `make_trackable` is its top allocator (6.6%) — the load runs before throwing
  `redirect()`; GC is 28% of its CPU profile.
- **not-found**: `SvelteKitError` construction 2.8% (stack capture for an expected 404).


## The dev server (`tools/dev-req.mjs base --prof`, session 2)

Dev allocates 2–4.5x what the production server does per request (home 631 vs 175 KB, items
5.6 vs 2.7 MB, api-small 210 vs 48 KB), with Node's HTTP server and Vite's middlewares in it. Owners
of the dev server's CPU over all 17 types: node 24.9%, vite 17.7%, kit 16.8%, devalue 12.4%,
pre-bundled deps (`.vite/deps_ssr`, i.e. svelte) 7.6%, GC 6.6%, rolldown 3.6% (Vite's
`BindingModuleInfo` hook calls). Kit's dev-only hot spot:
`exports/vite/dev/generate_manifest.js:292` `add_by_url` / `:277` `find_deps` / `:284` `add`:
**6.4% inclusive** — the dev manifest walks Vite's module graph per request to collect the
CSS/JS dependencies of the route's nodes. Also `exports/vite/dev/index.js:325` (the dev
middleware) 9.8% inclusive, `utils/url.js` and `runtime/server/respond.js` as in production. Full
list: `out/logs/dev-req-base-prof.log`, profile `out/dev-req/base-prof.cpuprofile`.

# m-3 function-level results: base f9d091c46 vs each branch

Node v26.15.1, pnpm (from `packageManager`, self-switched to 12.21.0), 4-core quiet machine, one measurement at a time.
Tool: `kit-bench/tools/fn-pair.mjs` (2f6d0ce8e), ABBA, 4 generations x 5 rounds x 20 pairs, one pinned core.
Alloc = V8 `total_allocated_bytes` per call (median of 20 windows >= 16 MB; windows with a major GC set aside).
CPU = median µs/op B vs A (paired). "A/A" = same tool, B := A, same workload (in the table: alloc A/A, CPU A/A).
A CPU delta smaller than its A/A spread (see the per-generation range in the logs) is not a result.
Raw logs: `logs/<label>.log` (each holds the A/B run and the A/A run). Scripts: `workloads/`, `run.sh`, `driver.sh`, `run-fields.sh`, `extract/`, `tools/`.

Branch shas (each one commit on f9d091c46): chunks 5a77a0b05, buffer-view 24cc442d9, form-utils c008e5bde, form-fields 09d2710a7,
diff-search-params 8efaf3ad4, link-info e76607059, resolve-route f9e6b49bf, decode-pathname f8a6b98f9, node-request-headers 2b13332ab,
collect-remote 6752b736e, revivers 1c78829e3.

| branch (sha) | function | workload (log) | alloc B/call A -> B (A/A) | CPU B/A (A/A) | identical returns | agrees with claim |
|---|---|---|---|---|---|---|
| base64-encode-chunks (5a77a0b05) | `base64_encode`, Buffer deleted | 56 B (`b64chunks-56`) | 1863 -> 784, -57.9% (-0.0%) | -42.5% (+0.7%) | yes | yes (claim 1802->742, CPU -34%) |
| | | 1.6 KB (`-1600`) | 54106 -> 17917, -66.9% (-0.7%) | -63.9% (-1.4%) | yes | yes (53126->17503; CPU -48%: mine larger) |
| | | 100 KB (`-100000`) | 3335163 -> 1057257, -68.3% (0.0%) | -69.5% (-0.9%) | yes | yes (3333703->1042039) |
| | | mixed, 9 sizes incl. 0, 32768, 32769, 65536, 65537 (`-mixed`) | -68.1% (0.0%) | -62.1% (-1.2%) | yes (chunk boundary) | n/a (boundary check) |
| | `stringify_remote_arg`, Buffer deleted (shared.js) | `{id:17,page:3}` (`stringify-arg-obj`) | 5988 -> 5319, -11.2% (+0.1%) | -4.7% (+0.7%) | yes | same sign, **smaller** (claim 7301->5868, -20%; delta 669 B vs 1433 B) |
| | | 40-key object (`-filter40`) | 59626 -> 36367, -39.0% (-0.2%) | -18.2% (+0.5%) | yes | same sign; my base is 59.6 KB vs claimed 229 KB (different object), -39% vs -24% |
| base64-encode-buffer-view (24cc442d9) | `base64_encode`, Buffer present | 16 B (`b64view-16`) | 204 -> 181 (+0.9%, windows range 50%+: below the counter's resolution) | -8.8% (-0.2%) | yes | alloc: n/a (claim: no change); CPU same sign, larger (claim 0.192->0.188, -2%) |
| | | 1 KB | 1656 -> 1528, -7.8% (-3.7%, range 11-17%) | -15.4% (+1.4%) | yes | yes (claim 0.464->0.393, -15%) |
| | | 64 KB | 132270 -> 132447, +0.1% (-0.1%) | -30.0% (+3.9%, per gen -22..+24%) | yes | yes (heap alloc same; claim 18.5->10.0 µs, -46%; mine -30%/-34% paired, noisy) |
| | | 1 MB | 9738 -> 5727, -41.2% (+0.1%, major GCs) | -38.5% (-0.2%) | yes | CPU yes (claim 334->195, -42%); heap alloc not claimed |
| | | identity set: 0,1,16,1024,65536,70000 B, offset views, SharedArrayBuffer view | | | **yes** | claimed identical: confirmed |
| | external memory (`tools/arraybuffers.mjs`, `logs/arraybuffers.log`) | 1 KB / 64 KB / 1 MB | base: ArrayBuffer growth per call 3.3 KB (pool slabs) / 6.5-13 KB / 0.94-1.05 MB; branch: 0 / 0 / 0 | | | yes (claimed copy -> none; 1 KB goes through Node's pool slabs, not "none" at base) |
| | out of contract: `Uint16Array` view | | | | **no**: base `AgM=`, branch `AgADAA==` | not claimed. Base encodes the elements truncated to bytes, branch the raw bytes. `base64_encode` is typed `Uint8Array`, so only a note |
| form-utils-hoist-regex (c008e5bde) | `set_nested_value` | `contact.addresses[0].street` (`formutils-set_nested`) | 1047 -> 586, -44.0% (-0.7%) | -3.2% (+0.3%) | yes | yes (claim 1358->909; delta 461 B vs 449 B) |
| | `convert_formdata` | 8 fields (`-convert`) | 10422 -> 8569, -17.8% (+0.1%) | -0.05% (-0.0%) | yes | yes (10682->8666; delta 1853 vs 2016) |
| | `create_field_proxy` read | `.name` (`-field_name`) | 881 -> 831, -5.7% (-0.3%) | +4.0% (A/A -7.1%, per gen -18..+14%) | yes | yes (558->500; delta 50 vs 58); CPU unresolved |
| | | `.items[0]` (`-field_items`) | 1479 -> 1377, -6.9% (-0.7%) | +1.3% (-2.7%) | yes | yes (1146->1033; delta 102 vs 113); CPU unresolved |
| form-fields-context-once (09d2710a7) | real `form.svelte.js`, jsdom, DEV off, 5 x 200k reads, one vitest process per variant, A/A = base run twice (`logs/fields-*.log`, `workloads/fields-alloc.spec.js`) | `form.fields` | 643 -> 290, (A/A 642) | not measured | yes (values JSON equal in all 3 runs) | yes (claim 644->292) |
| | | `.name.value()` | 1954 -> 1601 (A/A 1953) | | | yes (1995->1642) |
| | | `.name.as('text').name` | 2559 -> 2204 (A/A 2559) | | | yes (2557->2203) |
| | | `.name.issues()` | 1882 -> 1529 (A/A 1882) | | | yes (1884->1531) |
| diff-search-params-same-query (8efaf3ad4) | `diff_search_params` extracted verbatim from each `client.js` (`extract/`) | no query (`diff-none`) | 467 -> 219, -53.0% (+2.1%) | -52.6% (+2.9%) | yes | alloc: same sign; claim 476->164, mine 219 (my B is 55 B higher) . CPU yes (0.098->0.034 claim, -65%; mine -53%) |
| | | same query `?tab=1&q=x` (`-same`) | 2008 -> 280, -86.1% (+0.3%) | -83.2% (+1.3%) | yes | yes (2124->226, CPU 0.498->0.060, -88%) |
| | | different query (`-diff`) | 1922 -> 1984, +3.2% (-0.1%) | +6.6% (-0.2%) | yes | yes (2004->2067 +3%; CPU +13%: mine smaller) |
| | | 12 cases incl. undefined old URL, repeated/reordered/encoded params, hash-only | -31.0% | -21.7% | **yes** | identity confirmed |
| link-info-rel (e76607059) | `get_link_info`, minimal DOM shim (`SVGAElement`, `document.baseURI`, `location.origin`, fake anchor with `getAttribute`/`hasAttribute`) | no `rel` (`link-norel`) | 746 -> 643, -13.8% (+0.8%) | -6.5% (-0.3%) | yes | yes (677->563, delta 114 vs 103; CPU 0.704->0.615, -13%: mine smaller, same sign) |
| | | `rel="noopener"` (`-noopener`) | 906 -> 894, -1.3% (+0.2%) | +0.3% (-0.2%) | yes | yes (811->810, no change) |
| | | 9 cases: missing/empty/noopener/external rel, other origin, target, download, invalid URL | | | **yes** | confirmed. Shim anchors are plain objects: a real `getAttribute` costs more, so absolute bytes/CPU are not DOM numbers |
| resolve-route-static-id (f9e6b49bf) | `resolve_route` | `/about` (`resolve-_about`) | 1071 -> 46, -95.7% (+0.7%) | -85.7% (+0.8%) | yes | yes (1049->3; my floor of ~40 B is the harness's spread call + closure) |
| | | `/settings/profile` | 1313 -> 37 (+1.1%) | -90.3% (+0.1%) | yes | yes (1265->0) |
| | | `/(app)/admin` | 1195 -> 59 (+0.3%) | -75.3% (-0.0%) | yes | yes (1153->73) |
| | | `/(app)/settings/billing` | 1406 -> 56 (-1.8%) | -82.6% (+0.7%) | yes | yes (1353->81) |
| | | `/blog/[slug]` + params (slow path) | 1602 -> 1599, -0.2% (+0.1%) | **+6.3%** (-0.1%, per gen +3.4..+9.2%) | yes | alloc yes (1553->1553). **CPU not claimed: slow-path IDs pay ~+0.04 µs for the extra regex test** |
| | | 20 IDs incl. queries, hashes, `//`, trailing slash, escapes, groups-only, rest/optional (`resolve-all`) | 1167 -> 573 per call, -50.9% (-0.5%) | -36.4% (+2.1%) | **yes** (incl. thrown errors, mapped to strings) | identity confirmed |
| | SSR, 20 links | | | | | can't be measured here (request level, outside m-3) |
| decode-pathname-no-percent (f8a6b98f9) | `decode_pathname` | `/`, `/settings/profile`, `/users/<uuid>` (`decode-static`) | 165.6 -> 5.2 per call (harness floor), -96.9% (+1.3%) | -89.6% (+1.2%) | yes | yes (121/161/185 -> 0) |
| | | `/caf%C3%A9/a%20b` (`decode-escaped`) | 224 -> 231, +3.1% (+4.3%, windows range 55%) | +2.0% (+0.3%) | yes | yes (160->160, unchanged) |
| | | 12 pathnames: `%25`, `%2525`, lone `%`, malformed `%E0%A4%A`, lone surrogate, `%7e`, space (`decode-all`) | 253 -> 189 per call, -25.1% (-0.4%) | -10.4% (-0.0%) | **yes** (same results, same error names) | identity confirmed |
| node-request-headers-object (2b13332ab) | `getRequest` on real `http.IncomingMessage` (fresh per op), `Request` returned unread | 16 headers, Chrome document (`getrequest-chrome`) | 19269 -> 8138, -57.8% (+0.0%) | -16.1% (+0.5%) | yes (see below) | yes (19.5 KB -> 8.5 KB) |
| | | 6 headers, `fetch()` (`getrequest-fetch`) | 10377 -> 5992, -42.3% (-0.1%) | -9.5% (+1.2%) | yes | yes (10.8 KB -> 6.2 KB) |
| | | check: 6 shapes incl. repeated/array `set-cookie`, empty value, numeric name, null-prototype headers, non-enumerable key, HTTP/2 with pseudo-headers + `Symbol(nodejs.http2.sensitiveHeaders)`; returns url, method and `[...request.headers]` (`getrequest-check`) | -36.5% | -7.9% | **yes** | confirmed. Both rows of the claim's HTTP/1.1 request tables are request level, can't be measured here |
| collect-remote-data-early-return (6752b736e) | `collect_remote_data` (awaited), `state.remote = {explicit:null, implicit:null}`; `<sveltekit:generated>` stubbed with a resolve hook | `collect-remote` | 1945 -> 1137, -41.5% (-0.4%) | -43.1% (+4.1%, per gen -8.6..+22.7%); paired -47.1% | yes | yes (1964->1135; time 0.30->0.16, -48%) |
| remote-arg-revivers-once (1c78829e3) | `parse_remote_arg`, args from each side's own `stringify_remote_arg`; `init_transport({})` (`Amount` transporter for custom) | `{id,page}` (`parse-obj`) | 1949 -> 1399, -28.2% (-1.3%) | -41.6% (-2.1%) | yes | yes (1856->1392; delta 550 vs 464) |
| | | string (`parse-str`) | 1275 -> 795, -37.7% (-0.7%) | -51.5% (+0.8%) | yes | yes (1293->837) |
| | | `{filter: Set(3), sort}` (`parse-set`) | 3538 -> 3031, -14.3% (+0.1%) | -27.3% (-1.0%) | yes | yes (3336->2951) |
| | | `{amount}` + custom transporter (`parse-custom`) | 2048 -> 1532, -25.2% (+1.1%) | -40.7% (-0.2%) | yes | yes (2125->1715) |
| | | all 8 (+ Map/Set/Date/-0/undefined/empty) (`parse-all`) | -16.5% (+0.2%) | -29.2% (-0.1%) | **yes** | identity confirmed; transport replaced via `init_transport` between calls was not exercised |

## Disagreements and caveats
- `stringify_remote_arg` under base64-encode-chunks: sign agrees, size is smaller for my `{id:17,page:3}` (-11%, 669 B saved vs the claimed 1433 B, -20%). My 40-key object saves -39% against the claimed -24%. The saving is proportional to the JSON length and the claim's arguments are not given, so this is a workload difference, not a contradiction. Cold (`--no-opt --no-maglev`) columns were not measured (fn-pair has no such mode).
- base64-encode-buffer-view 16 B: claimed CPU flat (0.192->0.188), mine -8.8% (A/A -0.2%). Same sign, larger.
- base64-encode-buffer-view 64 KB CPU: -30% vs claimed -46%; the A/A per-generation spread is -22%..+24%, so only the sign is resolved.
- `Uint16Array` input to `base64_encode` gives different output on base and branch. Outside the function's type contract.
- resolve-route-static-id: IDs with params take ~6% more CPU (extra regex test), at equal bytes. The commit message doesn't mention it.
- form-utils-hoist-regex and diff-search-params "different query" CPU effects are inside or near the A/A spread (see logs).
- Not measurable at function level here: resolve SSR row, node-request-headers HTTP/1.1 request rows, "cold" columns everywhere, CPU for form-fields-context-once (jsdom spec only counts bytes).
- Harness floor: fn-pair calls `fn(...args)` per case; ~5-40 B/call of the "after" figures for near-zero-alloc functions is harness cost.
- form-fields-context-once was run with vitest in the worktree (an untracked `zz-fields-alloc.spec.js` copied in and deleted afterwards; no tracked file in any worktree was changed). Worktree `git status` was clean after.

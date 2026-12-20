# RESULTS m-1: per-request server path, base vs each branch

Base f9d091c46 (kit 3.5.3). Node v26.15.1, pnpm 12.21.0 (no `Exec format error`). 4 cores, quiet machine, one measurement at a time, bench lock.
Tool: `tools/ssr-pair.mjs` (bench/perf-harness @ 2f6d0ce8e + one patch, `scripts/vite-config-tracing-env.patch`: the fixture's `tracing.server` can be switched off with `KIT_BENCH_TRACING=off`).
Response identity (status, headers, body, CSP nonces normalised): 17/17 types identical in every one of the 20+ full-mix runs and in all focused runs.

## Why two fixture modes
The fixture has `tracing.server: true` (no-op tracer). All claims in the commit messages are for tracing **off**, and two of the branches (telemetry, propagate) only change the tracing-off path, so I built every variant twice: **ON** (fixture as shipped) and **OFF** (`_nt` builds). OFF is the one that tests the claims. The fixture's absolute numbers differ from the commit tables (home = 172 KB/request here vs 90 KB in the commits: bigger hooks, 3-handle `sequence`, more spans), so only the **deltas** are compared.

## A/A control (base vs base2, two separate builds, both slot orders)
- 6 generations x 5 rounds x 30 pairs, 17 types ("full" runs). Per-type alloc spread: typically |0.1-0.7|%, but isolates settle into different JIT states: `action` +2.3%, `remote-ssr` +4.9%/-1.2% (ON), `items` +3.7% (+100 KB), `remote-ssr` +6.1%, `gen-member` +2.9..+4.8% (OFF). Geomean over 17 types: alloc +0.11/+0.36% (ON), +0.74/+0.33% (OFF). Mutator-median per type about +-3% (up to +-5.5%); geomean -1.1/+1.7% (ON), -1.5/+1.2% (OFF).
- Focused runs: 5 types (`home|api-small|api-items|gen-member|not-found`) x 12 generations ("12g"): A/A alloc within +-0.35 KB (+0.77 KB once, `gen-member`; ON `gen-member` +3.1 KB once), mutator-median within +-2.4%.
- Consequence: **a request-level alloc delta under ~1% (about 1.7 KB on `home`) is not resolvable in a 6-generation full run**; most per-branch claims are 0.1-0.5 KB. They are resolved only in the 12g focused runs (A/A +-0.35 KB). CPU deltas below about 2-3% are noise for any single run.
- `ssr-pair` does not count promises, so the "N promises" half of the claims can't be measured here.
- CPU caveat found: the *type mix* changes JIT state. `sequence` (tracing ON) shows +8..+10% mutator time on `home`/`not-found` in both 12g *filtered* runs (rr, rr2: also +1.9/+2.2 KB alloc instead of -1.6 KB), but +0.5% (-1.8 KB) in the full 17-type run with 12 generations (`out/m1-full12.txt`), and about neutral OFF. Treat as unresolved, see below.

## Per branch (tracing OFF, 12g focused; alloc = B/request, B minus A; CPU = mutator-median Δ%, A/A +-2.4%)
Columns: home | api-items | api-small | not-found | gen-member. A/A: home +305/-20, api-items +190/-122, api-small -28/-144, not-found +274/+348, gen-member -273/+764 B.

| branch | sha | alloc Δ B (OFF, 12g) | CPU med Δ% (OFF, 12g) | full 6g, 17 types, geomean OFF: alloc / CPU med | ON geomean alloc / CPU med | claim agrees? |
|---|---|---|---|---|---|---|
| perf/telemetry-skip-span-when-off | 1d41fb980 | -3117 / -2617 / -2392 / -4971 / -6169 | -3.3 / -1.1 / -2.5 / -4.3 / -5.2 | -3.02% / -0.15% | +0.03% / +0.08% | **Agrees**, same sign; saving is 2-4x larger than the commit's -1.2..-1.7 KB (my fixture runs about 5 spans per request: handle, resolve, 3 sequence handlers, loads; 520 B per span as in its function-level row). CPU lowers 1-5% (not claimed). ON: no change, as expected. |
| perf/propagate-context-only-with-tracing | 825ac5b68 | -979 / -812 / -374 / -1047 / -2399 | -1.6 / -0.8 / -3.0 / -3.6 / -1.8 | -0.18% / -0.70% | +0.16% / -1.01% | **Agrees** (same sign on 5/5; claim -0.24..-0.52 KB, mine -0.4..-2.4 KB, larger where the request makes internal subrequests). ON: no change expected, none resolved. |
| perf/lazy-fetch-cookie-parse | e61b8849d | -851 / -907 / -510 / -322 / -176 | +0.4 / -2.3 / -4.5 / 0.0 / +0.3 | -0.09% / +0.17% | -0.24% / +0.04% | **Agrees** on alloc (5/5 negative, claim -0.29..-0.45 KB, mine -0.2..-0.9 KB). CPU: not claimed, not resolved. |
| perf/reserved-params-only-with-query | a750be3cf | -190 / -619 / -202 / +764 / -103 | -1.2 / -0.3 / +1.0 / -1.4 / -1.6 | -0.22% / -0.30% | +0.35% / -0.60% | **Weak / can't resolve**: 4/5 negative, size 0.1-0.6 KB, equal to the 12g A/A spread (+0.77 KB once); `not-found` +764 B. The commit itself calls this within noise. The claim's query-string row (`GET /about?tab=notes`, +72 B) is not measured separately (`cookies` and `action` requests carry a query, not analysed individually). |
| perf/node-type-lastindexof | 7311d3d7e | -236 / -324 / -237 / +459 / -1276 | +1.3 / +0.2 / +0.1 / +0.4 / +0.4 | +0.25% / -0.80% | -0.49% / -1.66% | **Weak / can't resolve**: 3/5 consistent with claim (-0.24..-0.32 KB vs claim -0.09..-0.31 KB), `not-found` +459, `gen-member` -1276; within or near noise. No CPU change claimed. |
| perf/sequence-skip-noop-transform | 64154ae35 | -1576 / -357 / +3 / -406 / -1760 | +2.4 / +0.7 / -0.5 / +0.3 / +1.2 | -0.76% / +0.57% | +0.08% / +0.54% | **Agrees OFF** (home -1.6 KB vs claim -1.2 KB; api-items -0.36 vs -0.26; not-found -0.41 vs -0.89). **Full ON run 12g: agrees** (home -1.8, blog -3.5, not-found -0.9 KB, mutator +0.5%). **But unstable**: the two ON *filtered* 12g runs show alloc +1.9..+2.2 KB and CPU +8..+10% on `home` (+9.5% `not-found`, +5% `gen-member`), and 6g full ON shows `gen-member` +20.9 KB. Consistent with the commit's own caveat that optimised code allocates ~40 B more per call; I can't tell whether this is a JIT-state artefact of the reduced type mix (the 17-type runs are neutral) or a real cost in some code-shape. Not resolved. |
| fix/prerender-inside-reroute-race (expect no change) | 54864280a | n/a (6g: see ON/OFF) | n/a | -0.58% / +1.78% | -0.04% / -0.83% | **No change resolved**, but not exactly flat in the 12g OFF run: alloc -969 / -255 / +160 / +1156 / -983 B (mixed sign, A/A +-0.35 KB, so noise or a few hundred B of shape-dependent effects), CPU +0.7..+3.0% (geomean +1.8% in the OFF 6g run, -0.8% ON). Not a significant regression, not proven zero either. |
| perf/skip-default-reroute **vs base** | fbfdf7d3e | -1002 / -918 / -274 / +1631 / +2059 | +4.4 / -1.1 / +1.3 / +2.2 / +1.4 | -0.50% / -2.80% | -0.08% / +0.64% | **Inconclusive vs base** (it contains the fix; the fix's own noise, above, dominates). 6g full OFF CPU geomean -2.8% / paired -2.7%. |
| perf/skip-default-reroute **vs fix branch** (what it changes) | fbfdf7d3e vs 54864280a | -485 / -746 / -583 / -798 / -312 | -2.7 / -1.1 / -0.4 / -2.8 / -3.1 | -0.17% / -1.84% | -0.60% / -0.01% | **Agrees**: 5/5 negative, claim -0.16..-0.42 KB, mine -0.3..-0.8 KB (function-level 601 B claim is consistent). CPU 0.4-3% lower on all 5 (not claimed; 6g full: -1.8% median, -1.9% paired OFF, 0.0%/-0.5% ON). |

6g full-run numbers are the 17-type runs (`out/m1-analysis.md`, `out/m1-matrix.txt` have all 17 types per branch, with the A/A rows). Per-type CPU in those runs is +-3% noise.

## telemetry + sequence merged (`git merge`, clean, no conflict, sha c84d165d9 local only, not pushed)
Tracing OFF, alloc B Δ (home / api-items / api-small / not-found / gen-member), 12g:

| | home | api-items | api-small | not-found | gen-member |
|---|--:|--:|--:|--:|--:|
| telemetry alone | -3117 | -2617 | -2392 | -4971 | -6169 |
| sequence alone | -1576 | -357 | +3 | -406 | -1760 |
| sum of the two | -4693 | -2974 | -2389 | -5377 | -7929 |
| merged (rr) | -4339 | -3165 | -3049 | -4170 | -6263 |
| merged (rr2, replicate) | -4287 | -3168 | -2695 | -3512 | -6908 |

**They roughly add up** (merged = 79-128% of the sum; the differences, 0.3-1.7 KB, are a bit more than the A/A spread but go both ways). 6g full OFF: geomean alloc -2.37% merged vs -3.02% telemetry, -0.76% sequence. CPU: merged +1..+4% on home/not-found (12g filtered, ±2.4% A/A), -2% on api-items/api-small, -0.98% geomean in the full run; not clearly different from zero. With tracing ON, merged shows only -0.2% geomean alloc (telemetry has no effect when tracing is on).

## What disagreed / is unresolved
1. sequence-skip-noop-transform: allocation saving and CPU depend on the request-type mix / JIT state (above): agrees in 5 runs, opposite sign (+2 KB, +8..10% CPU on `home`) in 2 focused tracing-on runs. Needs a function-level or no-iso check by whoever owns that branch.
2. reserved-params and node-type: claimed 0.1-0.3 KB savings are inside the noise of this fixture even at 12 generations; I can neither confirm nor refute.
3. prerender-fix: expected no change; mixed-sign +-1 KB, +0.7..+3% CPU in one OFF run, not resolved either way.
4. Commit tables' absolute numbers can't be compared (different fixture); promise counts can't be measured by ssr-pair.

## Files
`scripts/` (driver scripts, aggregation, vite patch), `out/logs-m1/` (raw logs, `tested-shas.txt`, build logs), `out/ssr-pair/*.json` (raw samples of every run), `out/m1-analysis.md`, `out/m1-matrix.txt`, `out/m1-rerun*.txt`, `out/m1-full12.txt`.
Run names: `aa-1,aa-2` (ON A/A), `aa-nt-1,aa-nt-2` (OFF A/A), `<v>-vs-base`, `<v>_nt-vs-base`, `skiprr[_nt]-vs-prefix` (6g full); `rr-*`, `rr2-*`, `rr3-*` (12g focused; rr2 has slot order reversed: A=variant, B=base), `full12-sequence`.

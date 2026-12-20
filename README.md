# kit perf results m-4 (sync and build work)

See RESULTS-m-4.md. Fixture: `apps/ssr` from `origin/bench/perf-harness`, then `node enlarge.mjs <app>`, `node add-big.mjs <app>`,
copy `fixture/tsconfig.json` to the app root and `fixture/app.html` to `src/app.html`.
Layout used: app in `/home/user/work/app`, kit checkout `wt/cur` switched by `use.sh <variant>`, Node v26.15.1.
Run order: `bench/run-sync.sh`, `bench/run-build.sh`, `bench/run-replay.sh` (needs a capture made with `BENCH_CAPTURE`, see RESULTS), `bench/run-lazyts.sh`, `bench/run-sort.sh`.

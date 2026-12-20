#!/usr/bin/env bash
# m-1 driver: one measurement at a time. Usage: bash scripts/m1-run.sh   (run from kit-bench)
set -u
export PATH=/tmp/claude-0/node/x/node-v26.15.1-linux-x64/bin:/opt/node22/bin:$PATH
export KIT_REPO=/home/user/wt/base
cd /home/user/kit-bench
L=out/logs-m1; mkdir -p $L out/ssr-pair
declare -A WT=( [base]=base [base2]=base [telemetry]=telemetry-skip-span-when-off [propagate]=propagate-context-only-with-tracing [cookie]=lazy-fetch-cookie-parse [reserved]=reserved-params-only-with-query [nodetype]=node-type-lastindexof [sequence]=sequence-skip-noop-transform [prefix]=prerender-fix [skiprr]=skip-default-reroute [merged]=merged-tel-seq )
# tracing-off builds (claims in the commit messages are for tracing off)
for v in "${!WT[@]}"; do
  KIT_BENCH_TRACING=off node tools/build-ssr.mjs ${v}_nt /home/user/wt/${WT[$v]} 2>&1 | grep -E "build-ssr\]|fail|rror" >> $L/builds-nt.log
done
pair() { # name A B [tag]
  node tools/ssr-pair.mjs $2 $3 --out out/ssr-pair/$1.json > $L/$1.log 2>&1
  echo "done $1 $(date +%T)" >> $L/progress.log
}
pair aa-2 base2 base
pair aa-nt-1 base_nt base2_nt
pair aa-nt-2 base2_nt base_nt
for t in "" _nt; do
  for v in telemetry propagate cookie reserved nodetype sequence prefix skiprr merged; do
    pair ${v}${t}-vs-base base${t} ${v}${t}
  done
  pair skiprr${t}-vs-prefix prefix${t} skiprr${t}
done
echo ALLDONE >> $L/progress.log

#!/usr/bin/env bash
# replicate of the CPU-regression-looking cases (sequence, merged; tracing on and off), reversed slot order (B first)
set -u
export PATH=/tmp/claude-0/node/x/node-v26.15.1-linux-x64/bin:/opt/node22/bin:$PATH
export KIT_REPO=/home/user/wt/base
cd /home/user/kit-bench; L=out/logs-m1
F='^(home|api-small|api-items|gen-member|not-found)$'
r() { node tools/ssr-pair.mjs $2 $3 --gens 12 --filter "$F" --out out/ssr-pair/$1.json > $L/$1.log 2>&1; echo "done $1 $(date +%T)" >> $L/progress3.log; }
r rr2-aa-on base2 base
r rr2-sequence sequence base
r rr2-merged merged base
r rr2-sequence_nt sequence_nt base_nt
r rr2-merged_nt merged_nt base_nt
echo ALLDONE >> $L/progress3.log

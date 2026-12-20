#!/usr/bin/env bash
# focused re-run (12 generations) of the types whose alloc A/A spread was large or whose sign flipped
set -u
export PATH=/tmp/claude-0/node/x/node-v26.15.1-linux-x64/bin:/opt/node22/bin:$PATH
export KIT_REPO=/home/user/wt/base
cd /home/user/kit-bench; L=out/logs-m1
F='^(home|api-small|api-items|gen-member|not-found)$'
r() { node tools/ssr-pair.mjs $2 $3 --gens 12 --filter "$F" --out out/ssr-pair/$1.json > $L/$1.log 2>&1; echo "done $1 $(date +%T)" >> $L/progress2.log; }
r rr-aa-nt base_nt base2_nt
r rr-telemetry_nt base_nt telemetry_nt
r rr-sequence_nt base_nt sequence_nt
r rr-merged_nt base_nt merged_nt
r rr-aa-on base base2
r rr-sequence base sequence
r rr-merged base merged
echo ALLDONE >> $L/progress2.log

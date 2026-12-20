#!/usr/bin/env bash
# 12-generation filtered runs (tracing off) for the remaining branches, to resolve the small allocation claims
set -u
export PATH=/tmp/claude-0/node/x/node-v26.15.1-linux-x64/bin:/opt/node22/bin:$PATH
export KIT_REPO=/home/user/wt/base
cd /home/user/kit-bench; L=out/logs-m1
F='^(home|api-small|api-items|gen-member|not-found)$'
r() { node tools/ssr-pair.mjs $2 $3 --gens 12 --filter "$F" --out out/ssr-pair/$1.json > $L/$1.log 2>&1; echo "done $1 $(date +%T)" >> $L/progress4.log; }
r rr3-aa-nt base2_nt base_nt
for v in propagate cookie reserved nodetype prefix skiprr; do r rr-${v}_nt base_nt ${v}_nt; done
r rr-skiprr_nt-vs-prefix prefix_nt skiprr_nt
echo ALLDONE >> $L/progress4.log

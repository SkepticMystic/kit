#!/bin/bash
# usage: run.sh <label> <rel-source-file> <export> <workload> <branch> [extra env VAR=val ...]   (A = base, B = branch worktree; also an A/A run)
set -e
export PATH=/tmp/claude-0/node/node-v26.15.1-linux-x64/bin:$PATH
HERE=$(cd $(dirname $0) && pwd); WT=${WT:-/home/user/wt}; BENCH=${BENCH:-/home/user/kit-bench}
label=$1; rel=$2; exp=$3; wl=$4; br=$5; shift 5
for kv in "$@"; do export "$kv"; done
A=$WT/base/$rel; B=$WT/$br/$rel
[ -n "$ABS_A" ] && A=$ABS_A && B=$ABS_B
echo "### $label  ($br)  $*" | tee -a $HERE/logs/$label.log
node $BENCH/tools/fn-pair.mjs $A $B $exp $HERE/workloads/$wl 2>&1 | tee -a $HERE/logs/$label.log
echo "### $label A/A" | tee -a $HERE/logs/$label.log
node $BENCH/tools/fn-pair.mjs $A $exp $HERE/workloads/$wl --aa 2>&1 | tee -a $HERE/logs/$label.log
